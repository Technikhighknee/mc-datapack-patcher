import {
  asNumber,
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  mapEmbeddedData,
  parseStructuredArgument,
  type Reporter,
  renderStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';
import { type Conversion, convertCompletely } from './conversion.ts';
import { convertDataArguments, selectedType } from './data-commands.ts';
import { STRONG_EFFECT_MESSAGE } from './effects.ts';
import { convertEntity, convertGameData } from './game-data.ts';
import { currentAttributeId, currentEnchantmentId, currentItemId } from './identifiers.ts';
import { convertTagTests } from './item-predicates.ts';
import { convertItemTag } from './item-tag.ts';
import { convertParticleOptions, optionCount } from './particles.ts';
import { isMacro, parseData, stringifySnbt } from './snbt.ts';
import { convertText } from './text-components.ts';

const ATTRIBUTE_OPERATIONS: Record<string, string> = {
  add: 'add_value',
  multiply: 'add_multiplied_total',
  multiply_base: 'add_multiplied_base',
};

/** Commands whose arguments with braces or brackets are text components. */
const TEXT_COMMANDS = new Set(['bossbar', 'scoreboard', 'team', 'tellraw', 'title']);

const MACRO_ITEM_MESSAGE =
  'This item is inserted by a macro. If it contains item data, the data must use the new form `item[component=value]`.';

export function convertCommand(command: Command, { report }: { report: Reporter }): void {
  const name = withoutDefaultNamespace(command.name);
  const conversion: Conversion = { report };
  const { args } = command;
  const convertAt = (index: number, convert: (argument: string) => string) => {
    const argument = args[index];
    if (index >= 0 && argument !== undefined) args[index] = convert(argument);
  };
  const convertItemAt = (index: number) =>
    convertAt(index, (item) => toItemStack(item, conversion));
  const convertBlockAt = (index: number, isFilter = false) =>
    convertAt(index, (block) => convertBlock(block, { report, isFilter }));

  for (const [index, argument] of args.entries()) {
    if (index < command.freeTextStart && argument.startsWith('@')) {
      args[index] = convertSelector(argument, conversion);
    }
  }

  switch (name) {
    case 'attribute':
      convertAt(1, currentAttributeId);
      if (args[2] === 'modifier' && args[3] === 'add') {
        const operation = args.length - 1;
        convertAt(operation, (text) => ATTRIBUTE_OPERATIONS[text] ?? text);
      }
      break;
    case 'clear':
      convertAt(1, (item) => toItemPredicate(item, conversion));
      break;
    case 'clone':
      convertBlockAt(args.indexOf('filtered') + 1 || -1, true);
      break;
    case 'data':
      convertDataArguments(args, 0, conversion);
      break;
    case 'effect':
      if (args[0] === 'give' && (asNumber(new Literal(args[4] ?? '')) ?? 0) > 127) {
        report.unsupported(STRONG_EFFECT_MESSAGE);
      }
      break;
    case 'enchant':
      convertAt(1, currentEnchantmentId);
      break;
    case 'execute':
      convertExecute(args, conversion, convertBlockAt);
      break;
    case 'fill':
      convertBlockAt(6);
      if (args[7] === 'replace') convertBlockAt(8, true);
      break;
    case 'function':
      if (args[1] === 'with') convertDataArguments(args, 1, conversion);
      else convertAt(1, (data) => convertDataArgument(data, conversion));
      break;
    case 'give':
      convertItemAt(1);
      break;
    case 'item':
      convertSlots(args);
      convertItemAt(args.indexOf('with') + 1 || -1);
      break;
    case 'loot':
      convertSlots(args);
      convertLootTool(args, convertItemAt);
      break;
    case 'particle':
      convertParticleArguments(args, conversion);
      break;
    case 'setblock':
      convertBlockAt(3);
      break;
    case 'summon':
      convertAt(4, (data) =>
        mapEmbeddedData(data, (entity) =>
          isObject(entity) ? convertEntity(entity, args[0], conversion) : entity,
        ),
      );
      break;
    default:
      if (TEXT_COMMANDS.has(name)) convertTextArguments(args, conversion);
      if (name === 'scoreboard') convertAt(3, renameStatistic);
  }
}

function convertDataArgument(argument: string, conversion: Conversion): string {
  return /^[{[]/.test(argument)
    ? mapEmbeddedData(argument, (value) =>
        convertGameData(value, { ...conversion, isCustom: true }),
      )
    : argument;
}

function convertTextArguments(args: string[], conversion: Conversion): void {
  for (const [index, argument] of args.entries()) {
    if (!/^[{[]/.test(argument)) continue;
    args[index] = mapEmbeddedData(argument, (value) => convertText(value, conversion));
  }
}

/** `minecraft.used:minecraft.scute` */
function renameStatistic(criterion: string): string {
  const [type, id] = criterion.split(':');
  if (!id?.startsWith('minecraft.')) return criterion;
  return `${type}:${currentItemId(id.replace('.', ':')).replace(':', '.')}`;
}

function convertSelector(selector: string, { report }: Conversion): string {
  const structured = parseStructuredArgument(selector);
  if (!structured.brackets) return selector;
  const entityType = selectedType(selector);
  for (const entry of structured.brackets) {
    if (entry.key.trim() !== 'nbt') continue;
    const [, negation, data] = /^(\s*!?\s*)([\s\S]*)$/.exec(entry.value)!;
    const converted = convertCompletely(report, (filterReport) =>
      mapEmbeddedData(data!, (filter) =>
        isObject(filter)
          ? convertEntity(filter, entityType, { report: filterReport, isFilter: true })
          : filter,
      ),
    );
    if (converted !== undefined) entry.value = negation + converted;
  }
  return renderStructuredArgument(structured);
}

function convertBlock(block: string, conversion: Conversion): string {
  const structured = parseStructuredArgument(block);
  if (structured.data === '') return block;
  const convert = (report: Reporter) =>
    mapEmbeddedData(structured.data, (data) =>
      isObject(data) ? convertEntity(data, undefined, { ...conversion, report }) : data,
    );
  if (!conversion.isFilter) structured.data = convert(conversion.report);
  else structured.data = convertCompletely(conversion.report, convert) ?? structured.data;
  return renderStructuredArgument(structured);
}

interface ItemArgument {
  id: string;
  /** Undefined if the data cannot be read, for example because of a macro. */
  tag: DataObject | undefined;
}

function parseItem(item: string, { report }: Conversion): ItemArgument | undefined {
  const brace = item.indexOf('{');
  const head = brace < 0 ? item : item.slice(0, brace);
  const dataText = brace < 0 ? '' : item.slice(brace);
  if (/^\$\(\w+\)$/.test(item)) report.warning(MACRO_ITEM_MESSAGE);
  if (head.includes('[')) return undefined;
  if (dataText === '') return { id: currentItemId(head), tag: {} };
  const tag = parseData(dataText);
  if (isObject(tag)) return { id: currentItemId(head), tag };
  report.unsupported(
    `The data of the item \`${head}\` cannot be read. Write it as components: \`${head}[custom_data={...}]\`.`,
  );
  return undefined;
}

/** `stick{Damage:1}` becomes `stick[damage=1]`. */
function toItemStack(argument: string, conversion: Conversion): string {
  const item = parseItem(argument, conversion);
  if (!item?.tag) return argument;
  const components = convertItemTag(item.tag, item.id, conversion);
  return withBrackets(item.id, toBracketEntries(components, '='));
}

/** `stick{a:1}` becomes `stick[custom_data~{a:1}]`, because it matched items with more data. */
function toItemPredicate(argument: string, conversion: Conversion): string {
  const item = parseItem(argument, conversion);
  if (!item?.tag) return argument;
  const itemId = item.id.startsWith('#') ? undefined : item.id;
  const { exact, partial, existing, excluded } = convertTagTests(item.tag, itemId, conversion);
  return withBrackets(item.id, [
    ...toBracketEntries(exact, '='),
    ...toBracketEntries(partial, '~'),
    ...existing.map(withoutDefaultNamespace),
    ...toBracketEntries(excluded, '=').map((entry) => `!${entry}`),
  ]);
}

function toBracketEntries(components: DataObject, operator: string): string[] {
  return Object.entries(components).map(
    ([id, value]) => withoutDefaultNamespace(id) + operator + stringifySnbt(value as DataValue),
  );
}

function withBrackets(id: string, entries: string[]): string {
  return entries.length === 0 ? id : `${id}[${entries.join(',')}]`;
}

function convertSlots(args: string[]): void {
  for (const [index, argument] of args.entries()) {
    if (argument === 'horse.armor') args[index] = 'armor.body';
  }
}

/** `loot ... mine <x> <y> <z> <tool>` and `loot ... fish <table> <x> <y> <z> <tool>` */
function convertLootTool(args: string[], convertItemAt: (index: number) => void): void {
  const mine = args.lastIndexOf('mine');
  const fish = args.lastIndexOf('fish');
  const tool = mine >= 0 ? mine + 4 : fish >= 0 ? fish + 5 : -1;
  if (tool >= 0 && !['mainhand', 'offhand'].includes(args[tool] ?? '')) convertItemAt(tool);
}

function convertExecute(
  args: string[],
  conversion: Conversion,
  convertBlockAt: (index: number, isFilter: boolean) => void,
): void {
  for (const [index, argument] of args.entries()) {
    if (argument === 'if' || argument === 'unless') {
      if (args[index + 1] === 'block') convertBlockAt(index + 5, true);
      if (args[index + 1] === 'data') convertDataArguments(args, index + 1, conversion);
    } else if (argument === 'store') {
      // store (result|success) <target> <path> <type> <scale>
      convertDataArguments(args, index + 1, conversion);
    }
  }
}

function convertParticleArguments(args: string[], conversion: Conversion): void {
  const [particle, ...rest] = args;
  if (particle === undefined || isMacro(new Literal(particle))) return;
  const id = withoutDefaultNamespace(particle);
  if (id === 'entity_effect' || id === 'ambient_entity_effect') {
    convertEffectParticle(args, id, conversion);
    return;
  }
  if (id === 'gust_emitter' || id === 'gust_dust') {
    conversion.report.unsupported(
      `The particle \`${id}\` was removed. Use \`gust_emitter_large\`, \`gust_emitter_small\` or \`small_gust\`.`,
    );
    return;
  }
  const count = optionCount(particle);
  const options = convertParticleOptions(particle, rest.slice(0, count), conversion);
  if (options) args.splice(0, count + 1, particle + stringifySnbt(options));
}

/** Without a count, the offsets were the color and the speed was its brightness. */
function convertEffectParticle(args: string[], id: string, { report }: Conversion): void {
  const [red, green, blue, speed, count] = args
    .slice(4, 9)
    .map((argument) => asNumber(new Literal(argument)));
  const color = [red, green, blue].map((channel) => (channel ?? 0) * (speed ?? 0));
  if (count !== 0 || color.some((channel) => channel < 0 || channel > 1)) {
    report.unsupported(
      `The particle \`${id}\` now needs a color, and \`ambient_entity_effect\` was removed. Write for example \`entity_effect{color:[1.0,0.0,0.0,1.0]}\`. With a count, the offsets used to vary the color.`,
    );
    return;
  }
  // The former ambient particle was the same with an opacity of 15 percent.
  const alpha = id === 'entity_effect' ? 1 : 0.15;
  const channels = [...color, alpha].map((channel) => {
    const text = String(Number(channel.toFixed(4)));
    return new Literal(text.includes('.') ? text : `${text}.0`);
  });
  args[0] = `entity_effect${stringifySnbt({ color: channels })}`;
  report.warning(
    'The color of this particle was taken from its offsets and speed. Check that it still looks the same.',
  );
}
