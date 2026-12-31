import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  mapEmbeddedData,
  parseStructuredArgument,
  renderStructuredArgument,
} from '#patch-api';

/** Properties with text that players see. */
const TEXT_PROPERTIES = ['text', 'translate', 'fallback', 'keybind'];
/** Properties that always hold a block or an item, so the namespace may be missing. */
const ID_PROPERTIES = [
  'block',
  'blocks',
  'CanDestroy',
  'CanPlaceOn',
  'id',
  'ingredient',
  'item',
  'items',
  'Name',
  'result',
  'stat',
  'template_item',
];
/** Commands in which `grass` without a namespace is always the block or item. */
const ITEM_AND_BLOCK_COMMANDS = [
  'clear',
  'clone',
  'fill',
  'give',
  'item',
  'loot',
  'particle',
  'setblock',
];
const STATISTIC =
  /^((?:minecraft\.)?(?:mined|crafted|used|broken|picked_up|dropped):(?:minecraft\.)?)grass$/;

/** Renames the block and item `grass`, and the loot table of the block. */
function renameId(id: string, allowsShortForm: boolean): string {
  if (id === 'minecraft:grass') return 'minecraft:short_grass';
  if (/^(?:minecraft:)?blocks\/grass$/.test(id)) return id.replace('grass', 'short_grass');
  if (allowsShortForm && id === 'grass') return 'short_grass';
  return id;
}

/** Converts JSON and SNBT, including data stored as strings. */
export function renameGrass(value: DataValue, allowsShortForm = false): DataValue {
  if (typeof value === 'string') {
    if (!value.includes('grass')) return value;
    const { head, brackets } = parseStructuredArgument(value);
    // `CanPlaceOn` can contain block states and data.
    if (brackets && allowsShortForm) return renameGrassArgument(value);
    if (head !== value) return mapEmbeddedData(value, (nested) => renameGrass(nested));
    if (/^\s*\[/.test(value)) return mapEmbeddedData(value, (nested) => renameGrass(nested));
    return renameId(value, allowsShortForm);
  }
  if (Array.isArray(value)) return value.map((item) => renameGrass(item, allowsShortForm));
  if (!isObject(value)) return value;
  for (const [key, child] of Object.entries(value)) {
    if (child === undefined) continue;
    if (key === 'translate' && child === 'block.minecraft.grass') {
      value.translate = 'block.minecraft.short_grass';
    }
    if (!TEXT_PROPERTIES.includes(key)) value[key] = renameGrass(child, isIdProperty(value, key));
  }
  return value;
}

function isIdProperty(object: DataObject, key: string): boolean {
  if (key === 'name') return isSameId(object.type, 'item');
  return ID_PROPERTIES.includes(key);
}

export function renameGrassInTag(tag: DataValue): DataValue {
  if (isObject(tag) && Array.isArray(tag.values)) tag.values = renameGrass(tag.values, true);
  return tag;
}

export function renameGrassInCommand(command: Command): void {
  const isItemOrBlockCommand = ITEM_AND_BLOCK_COMMANDS.includes(command.name);
  const end = command.freeTextStart;
  command.args = command.args.map((argument, index) => {
    if (index >= end || !argument.includes('grass')) return argument;
    const statistic =
      command.name === 'scoreboard' ? argument.replace(STATISTIC, '$1short_grass') : argument;
    if (statistic !== argument) return statistic;
    const isBlockCheck = command.name === 'execute' && command.args[index - 4] === 'block';
    const isItemOrBlock = isItemOrBlockCommand && command.args[index - 1] !== 'entity';
    if (isBlockCheck || isItemOrBlock) return renameGrassArgument(argument);
    if (command.args[index - 1] === 'value') return renameQuotedId(argument);
    // Filters in data paths, such as `Inventory[{id:"minecraft:grass"}]`.
    return mapEmbeddedData(renamePathFilters(argument), (value) => renameGrass(value));
  });
}

/** An item or block argument such as `grass{...}`, or a selector. */
function renameGrassArgument(argument: string): string {
  const structured = parseStructuredArgument(argument);
  structured.head = renameId(structured.head, true);
  return mapEmbeddedData(renderStructuredArgument(structured), (value) => renameGrass(value));
}

function renameQuotedId(argument: string): string {
  if (/^["']/.test(argument))
    return argument.replace(/^(["'])minecraft:grass\1$/, '$1minecraft:short_grass$1');
  return mapEmbeddedData(argument, (value) => renameGrass(value));
}

function renamePathFilters(argument: string): string {
  if (/^[@{["']/.test(argument)) return argument;
  return argument.replace(/\[(\{.*?\})\]/g, (_match, filter: string) => {
    return `[${mapEmbeddedData(filter, (value) => renameGrass(value))}]`;
  });
}
