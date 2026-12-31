import { isObject, mapEmbeddedData, parseStructuredArgument, type Reporter } from '#patch-api';
import { convertAttributeModifier } from './attribute-modifiers.ts';
import type { Conversion } from './conversion.ts';
import {
  type ConvertedPath,
  convertAssignment,
  convertFieldValue,
  convertPath,
  type PathKind,
} from './data-paths.ts';
import { convertEntity, convertGameData } from './game-data.ts';
import { parsePath } from './path-syntax.ts';
import { parseData, stringifySnbt } from './snbt.ts';

const KINDS: PathKind[] = ['entity', 'block', 'storage'];

/** The position of a path after `entity <target>`, `block <x> <y> <z>` or `storage <id>`. */
function findPath(
  args: string[],
  kindIndex: number,
): { kind: PathKind; index: number } | undefined {
  const kind = KINDS.find((candidate) => candidate === args[kindIndex]);
  if (!kind) return undefined;
  return { kind, index: kindIndex + (kind === 'block' ? 4 : 2) };
}

function convertPathAt(
  args: string[],
  kindIndex: number,
  report: Reporter,
): { converted: ConvertedPath; index: number } | undefined {
  const location = findPath(args, kindIndex);
  const path = location && args[location.index];
  if (path === undefined) return undefined;
  const converted = convertPath(path, location!.kind, report);
  if (!converted.isUnsupported) args[location!.index] = converted.path;
  return { converted, index: location!.index };
}

/**
 * Converts data targets, paths and values. `start` is the index of the word before the target:
 * `get entity @s SelectedItem.tag`, `data entity @s ...` or `result entity @s ...`.
 */
export function convertDataArguments(args: string[], start: number, conversion: Conversion): void {
  const { report } = conversion;
  switch (args[start]) {
    case 'merge':
      convertMergedData(args, start + 1, conversion);
      break;
    case 'modify':
      convertModification(args, conversion);
      break;
    case 'with':
      convertMacroSource(args, start + 1, conversion);
      break;
    case 'result':
    case 'success':
      convertStoreTarget(args, start + 1, report);
      break;
    default:
      convertPathAt(args, start + 1, report);
  }
}

function convertMergedData(args: string[], kindIndex: number, conversion: Conversion): void {
  const location = findPath(args, kindIndex);
  const data = location && args[location.index];
  if (data === undefined) return;
  const entityType = location!.kind === 'entity' ? selectedType(args[kindIndex + 1]) : undefined;
  args[location!.index] = mapEmbeddedData(data, (value) =>
    location!.kind !== 'storage' && isObject(value)
      ? convertEntity(value, entityType, conversion)
      : convertGameData(value, { ...conversion, isCustom: true }),
  );
}

/** The entity type that a selector requires, if there is only one. */
export function selectedType(selector = ''): string | undefined {
  const entry = parseStructuredArgument(selector).brackets?.find(
    ({ key }) => key.trim() === 'type',
  );
  const type = entry?.value.trim();
  return type && !/^[!#]/.test(type) ? type : undefined;
}

/** `function example:macro with entity @s SelectedItem.tag` */
function convertMacroSource(args: string[], kindIndex: number, conversion: Conversion): void {
  const location = findPath(args, kindIndex);
  const nodes = location && parsePath(args[location.index] ?? '');
  const last = nodes?.at(-1);
  const isWholeTag = location && location.kind !== 'storage' && last && 'key' in last;
  if (isWholeTag && last.key === 'tag') {
    // Macro arguments are read by name, and names chosen by the author are custom data.
    args[location.index] = convertPath(
      `${args[location.index]}.placeholder`,
      location.kind,
      conversion.report,
    ).path.replace(/\.placeholder$/, '');
    return;
  }
  convertPathAt(args, kindIndex, conversion.report);
}

function convertStoreTarget(args: string[], kindIndex: number, report: Reporter): void {
  const result = convertPathAt(args, kindIndex, report);
  if (!result?.converted.hasNewStructure) return;
  report.unsupported(
    'A number can no longer be stored here because this item property has another structure now.',
  );
}

/** `modify <target> <path> (set|merge|append|prepend|insert <index>) (value|from|string) ...` */
function convertModification(args: string[], conversion: Conversion): void {
  const { report } = conversion;
  const target = convertPathAt(args, 1, report);
  if (!target) return;
  const operationStart = target.index + 1;
  const sourceIndex = operationStart + (args[operationStart] === 'insert' ? 2 : 1);
  if (args[sourceIndex] !== 'value') {
    const source = convertPathAt(args, sourceIndex + 1, report);
    reportDifferentStructures(target.converted, source?.converted, report);
    return;
  }
  // Only the last argument can contain spaces in quotes, and splitting is lossless.
  const text = args.slice(sourceIndex + 1).join(' ');
  const isCustom = args[1] === 'storage' || /custom_data|^data\b/.test(target.converted.path);
  convertModificationValue(
    args,
    { target, operationStart, sourceIndex, text },
    { ...conversion, isCustom },
  );
}

interface ModificationValue {
  target: { converted: ConvertedPath; index: number };
  operationStart: number;
  sourceIndex: number;
  text: string;
}

function convertModificationValue(
  args: string[],
  { target, operationStart, sourceIndex, text }: ModificationValue,
  conversion: Conversion,
): void {
  const { converted } = target;
  if (converted.isUnsupported) return;
  const value = parseValue(text);
  if (converted.hasNewStructure && converted.tagPath) {
    const operation = args.slice(operationStart, sourceIndex);
    const assignment =
      value === undefined ? undefined : convertAssignment(converted, operation, value, conversion);
    if (!assignment) {
      conversion.report.unsupported(
        'This item property has another structure now, so the value cannot be converted. Set the component as a whole.',
      );
      return;
    }
    args.splice(
      target.index,
      args.length,
      assignment.path,
      ...assignment.operation,
      'value',
      stringifySnbt(assignment.value),
    );
    return;
  }
  if (value === undefined) return;
  const field = parsePath(converted.path)?.findLast((node) => 'key' in node);
  const fieldName = field && 'key' in field ? field.key : '';
  if (/^minecraft:(?:block_)?entity_data$/.test(fieldName) && isObject(value) && !value.id) {
    conversion.report.unsupported(
      `The component \`${fieldName}\` now needs the \`id\` of the entity or block entity. Add it to the data.`,
    );
  }
  const before = stringifySnbt(value);
  const isAddition = ['append', 'insert', 'prepend'].includes(args[operationStart]!);
  const after = stringifySnbt(
    fieldName === 'modifiers' && converted.tagPath
      ? convertAttributeModifier(value, conversion)
      : convertFieldValue(converted, isAddition, value, conversion),
  );
  if (before !== after) args.splice(sourceIndex + 1, args.length, after);
}

/** Parses any SNBT value, including numbers and strings. */
function parseValue(text: string) {
  const wrapped = parseData(`{value:${text}}`);
  return isObject(wrapped) ? wrapped.value : undefined;
}

function reportDifferentStructures(
  target: ConvertedPath,
  source: ConvertedPath | undefined,
  report: Reporter,
): void {
  if (!target.hasNewStructure && !source?.hasNewStructure) return;
  const isSameProperty =
    target.hasNewStructure &&
    source?.hasNewStructure &&
    JSON.stringify(target.tagPath) === JSON.stringify(source.tagPath);
  if (isSameProperty) return;
  report.unsupported(
    'The copied item data has another structure now. For custom data, copy `components."minecraft:custom_data"` instead of `tag`. Otherwise, adapt all commands that use the copy.',
  );
}
