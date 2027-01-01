import {
  type Change,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type,
  type Usage,
  withoutDefaultNamespace,
} from '#patch-api';

const CONTAINERS = [
  'barrel',
  'blast_furnace',
  'brewing_stand',
  'chest',
  'dispenser',
  'dropper',
  'furnace',
  'hopper',
  'shulker_box',
  'smoker',
  'trapped_chest',
];

export const containerLootChanges: Change[] = [
  {
    title: '`set_contents` and `set_loot_table` name the `type` of the container',
    at: [type('SetContents'), type('SetLootTable')],
    update: addType,
    mentions: ['set_contents', 'set_loot_table'],
  },
];

/** The container is the item of the entry, or of the table, that the function belongs to. */
function addType(lootFunction: DataObject, { parents, report }: Usage): void {
  for (const { value } of parents.toReversed()) {
    if (!isObject(value)) continue;
    const items = [...new Set(itemsIn(value))];
    if (items.length === 0) continue;
    const containers = new Set(items.map(containerOf));
    const [container] = containers;
    if (containers.size > 1 || !container) break;
    lootFunction.type = `minecraft:${container}`;
    return;
  }
  lootFunction.type = 'minecraft:chest';
  report.warning(
    `The loot function \`${lootFunction.function}\` now needs the \`type\` of the container, but it is not clear which item it changes. It is "minecraft:chest" now. The game stores the type in the item, but all containers can be placed with it.`,
  );
}

function itemsIn(value: DataValue): string[] {
  if (Array.isArray(value)) return value.flatMap(itemsIn);
  if (!isObject(value)) return [];
  // The entries of `set_contents` are what the container contains.
  if (value.function !== undefined) return [];
  const own = isSameId(value.type, 'item') && typeof value.name === 'string' ? [value.name] : [];
  return [
    ...own,
    ...Object.values(value).flatMap((child) => (child === undefined ? [] : itemsIn(child))),
  ];
}

function containerOf(item: string): string | undefined {
  const block = withoutDefaultNamespace(item);
  const container = block.endsWith('_shulker_box') ? 'shulker_box' : block;
  return CONTAINERS.includes(container) ? container : undefined;
}
