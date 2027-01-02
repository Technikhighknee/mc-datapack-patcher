import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  replaceProperties,
} from '../formats/data.ts';
import { detectIndent, parseJson, stringifyJson } from '../formats/json.ts';
import { DataSyntaxError } from '../formats/text-scanner.ts';
import type { PackFormat } from '../patch-api/patch-definition.ts';
import type { DatapackFiles } from './datapack-files.ts';
import { DatapackError } from './errors.ts';

export const METADATA_PATH = 'pack.mcmeta';

/** From this data pack format on, `min_format` and `max_format` replace `pack_format`. */
const FIRST_MIN_MAX_FORMAT = 82;

type FormatTuple = readonly [major: number, minor: number];

export interface FormatRange {
  min: FormatTuple;
  max: FormatTuple;
}

export interface PackMetadata {
  /** The single format the pack was made for, if it declares one. */
  mainFormat: PackFormat | undefined;
  /** All formats the pack claims to support. */
  range: FormatRange;
  overlays: { directory: string; range: FormatRange }[];
}

/** Reads `pack.mcmeta` or explains to the user why the file is not a usable datapack. */
export function readPackMetadata(files: DatapackFiles): PackMetadata {
  const bytes = files.get(METADATA_PATH);
  if (!bytes) throw new DatapackError(`The datapack does not contain ${METADATA_PATH}.`);
  let value: DataValue;
  try {
    value = parseJson(new TextDecoder().decode(bytes)).value;
  } catch (error) {
    if (!(error instanceof DataSyntaxError)) throw error;
    throw new DatapackError(`${METADATA_PATH} is not valid JSON: ${error.message}.`);
  }
  return parsePackMetadata(value);
}

export function parsePackMetadata(value: DataValue): PackMetadata {
  const pack = isObject(value) ? value.pack : undefined;
  if (!isObject(pack)) throw new DatapackError(`${METADATA_PATH} has no "pack" section.`);
  const mainFormat = asNumber(pack.pack_format);
  const range =
    readRange(pack) ?? (mainFormat === undefined ? undefined : singleFormatRange(mainFormat));
  if (!range) throw new DatapackError(`${METADATA_PATH} does not declare a pack format.`);
  return {
    mainFormat: mainFormat ?? (compare(range.min, range.max) === 0 ? range.min : undefined),
    range,
    overlays: overlayEntries(value).flatMap((entry) => {
      const overlayRange = readRange(entry);
      return typeof entry.directory === 'string' && overlayRange
        ? [{ directory: entry.directory, range: overlayRange }]
        : [];
    }),
  };
}

/** Rewrites metadata so that the pack and its active overlays target exactly one format. */
export function retargetMetadata(value: DataValue, from: PackFormat, to: PackFormat): void {
  if (!isObject(value) || !isObject(value.pack)) return;
  setFormat(value.pack, to, 'supported_formats', true);
  if (toTuple(to)[0] >= FIRST_MIN_MAX_FORMAT && isObject(value.overlays)) {
    // The game rejects the whole file if any overlay, used or not, declares formats the old way.
    value.overlays.entries = overlayEntries(value).filter((entry) => {
      const range = readRange(entry);
      return range !== undefined && includesFormat(range, from);
    });
  }
  for (const entry of overlayEntries(value)) {
    const range = readRange(entry);
    if (range && includesFormat(range, from)) setFormat(entry, to, 'formats', false);
  }
}

/** Hides files of the game whose path matches, as if they did not exist. */
export function hideGameFiles(value: DataValue, namespace: string, pathPattern: string): void {
  if (!isObject(value)) return;
  const filter = isObject(value.filter) ? value.filter : {};
  const block = Array.isArray(filter.block) ? filter.block : [];
  const entry = { namespace: `^${namespace}$`, path: pathPattern };
  value.filter = { ...filter, block: [...block, entry] };
}

/** Tells which files of the game a datapack hides, or undefined if it hides none. */
export function hiddenGameFiles(
  value: DataValue | undefined,
): ((path: string) => boolean) | undefined {
  const filter = isObject(value) && isObject(value.filter) ? value.filter : {};
  const block = Array.isArray(filter.block) ? filter.block : [];
  const patterns = block.flatMap((entry) => {
    if (!isObject(entry)) return [];
    const namespace = toPattern(entry.namespace);
    const path = toPattern(entry.path);
    return path && namespace?.test('minecraft') ? [path] : [];
  });
  if (patterns.length === 0) return undefined;
  return (path) => patterns.some((pattern) => pattern.test(path));
}

/** The game searches anywhere in the text, and everything matches if there is no expression. */
function toPattern(text: DataValue | undefined): RegExp | undefined {
  if (text === undefined) return /(?:)/;
  try {
    return typeof text === 'string' ? new RegExp(text) : undefined;
  } catch {
    return undefined;
  }
}

/** Returns the metadata without the overlays in the given directories. */
export function removeOverlays(metadata: Uint8Array, directories: readonly string[]): Uint8Array {
  const text = new TextDecoder().decode(metadata);
  const { value } = parseJson(text);
  const overlays = isObject(value) && isObject(value.overlays) ? value.overlays : undefined;
  if (overlays && Array.isArray(overlays.entries)) {
    overlays.entries = overlays.entries.filter(
      (entry) => !(isObject(entry) && directories.includes(String(entry.directory))),
    );
  }
  return new TextEncoder().encode(`${stringifyJson(value, detectIndent(text))}\n`);
}

export function includesFormat(range: FormatRange, format: PackFormat): boolean {
  const tuple = toTuple(format);
  return compare(range.min, tuple) <= 0 && compare(tuple, range.max) <= 0;
}

export function isSameFormat(left: PackFormat, right: PackFormat): boolean {
  return compare(toTuple(left), toTuple(right)) === 0;
}

export function isNewerFormat(format: PackFormat, reference: PackFormat): boolean {
  return compare(toTuple(format), toTuple(reference)) > 0;
}

export function formatPackFormat(format: PackFormat): string {
  return typeof format === 'number' ? String(format) : format.join('.');
}

export function formatRange({ min, max }: FormatRange): string {
  const text = (tuple: FormatTuple) =>
    tuple[1] === 0 || tuple[1] === Number.POSITIVE_INFINITY ? String(tuple[0]) : tuple.join('.');
  return text(min) === text(max) ? text(min) : `${text(min)}–${text(max)}`;
}

/** Keeps unrelated properties and places the format where it was before. */
function setFormat(
  target: DataObject,
  format: PackFormat,
  legacyRangeKey: string,
  hasMainFormat: boolean,
): void {
  const [major, minor] = toTuple(format);
  const properties: [string, DataValue][] =
    major >= FIRST_MIN_MAX_FORMAT
      ? [
          ['min_format', [major, minor]],
          ['max_format', [major, minor]],
        ]
      : [[hasMainFormat ? 'pack_format' : legacyRangeKey, major]];
  const formatKeys = new Set(['pack_format', 'min_format', 'max_format', legacyRangeKey]);
  const entries = Object.entries(target);
  const position = Math.max(
    0,
    entries.findIndex(([key]) => formatKeys.has(key)),
  );
  const others = entries.filter(([key]) => !formatKeys.has(key));
  replaceProperties(target, [
    ...others.slice(0, position),
    ...properties,
    ...others.slice(position),
  ]);
}

function overlayEntries(value: DataValue): DataObject[] {
  const overlays = isObject(value) ? value.overlays : undefined;
  const entries = isObject(overlays) ? overlays.entries : undefined;
  return Array.isArray(entries) ? entries.filter(isObject) : [];
}

/** Understands every documented notation: `48`, `[42, 48]`, `{min_inclusive, max_inclusive}`. */
function readRange(source: DataObject): FormatRange | undefined {
  const min = readTuple(source.min_format, 0);
  const max = readTuple(source.max_format, Number.POSITIVE_INFINITY);
  if (min && max) return { min, max };

  const range = source.supported_formats ?? source.formats;
  const single = asNumber(range);
  if (single !== undefined) return singleFormatRange(single);
  const bounds = Array.isArray(range)
    ? [range[0], range.at(-1)]
    : isObject(range)
      ? [range.min_inclusive, range.max_inclusive]
      : [];
  const lower = asNumber(bounds[0]);
  const upper = asNumber(bounds[1]);
  if (lower === undefined || upper === undefined) return undefined;
  return { min: [lower, 0], max: [upper, Number.POSITIVE_INFINITY] };
}

function readTuple(value: DataValue | undefined, defaultMinor: number): FormatTuple | undefined {
  const [major, minor] = Array.isArray(value) ? value.map(asNumber) : [asNumber(value)];
  return major === undefined ? undefined : [major, minor ?? defaultMinor];
}

function singleFormatRange(major: number): FormatRange {
  return { min: [major, 0], max: [major, Number.POSITIVE_INFINITY] };
}

function toTuple(format: PackFormat): FormatTuple {
  return typeof format === 'number' ? [format, 0] : format;
}

function compare(left: FormatTuple, right: FormatTuple): number {
  return left[0] - right[0] || (left[1] === right[1] ? 0 : left[1] - right[1]);
}
