import {
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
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

/**
 * `set_contents` and `set_loot_table` need the type of the container, which is known if they
 * belong to an item entry.
 */
export function addContainerTypes(value: DataValue, report: Reporter, item?: string): void {
  if (Array.isArray(value)) {
    for (const child of value) addContainerTypes(child, report, item);
    return;
  }
  if (!isObject(value)) return;
  const isContainerFunction =
    isSameId(value.function, 'set_contents') || isSameId(value.function, 'set_loot_table');
  if (isContainerFunction && value.type === undefined) addType(value, item, report);
  const current =
    isSameId(value.type, 'item') && typeof value.name === 'string' ? value.name : item;
  for (const child of Object.values(value)) {
    if (child !== undefined) addContainerTypes(child, report, current);
  }
}

function addType(lootFunction: DataObject, item: string | undefined, report: Reporter): void {
  const block = withoutDefaultNamespace(item ?? '');
  const container = block.endsWith('_shulker_box') ? 'shulker_box' : block;
  if (CONTAINERS.includes(container)) {
    lootFunction.type = `minecraft:${container}`;
    return;
  }
  report.unsupported(
    `The loot function \`${lootFunction.function}\` now needs the \`type\` of the container. Add the block entity type, for example "minecraft:chest".`,
  );
}
