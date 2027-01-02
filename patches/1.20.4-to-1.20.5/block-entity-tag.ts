import {
  asNumber,
  blockEntityOf,
  type DataObject,
  type DataValue,
  isObject,
  type Usage,
  withoutDefaultNamespace,
} from '#patch-api';
import { DYE_COLORS } from './identifiers.ts';
import { toInteger } from './snbt.ts';

/** Block entities whose item form stores its content in the `container` component. */
const CONTAINERS = [
  'barrel',
  'blast_furnace',
  'brewing_stand',
  'campfire',
  'chest',
  'chiseled_bookshelf',
  'crafter',
  'dispenser',
  'dropper',
  'furnace',
  'hopper',
  'shulker_box',
  'smoker',
  'trapped_chest',
];

/** Fields that became a component of their own, by the block entities that have them. */
const DEDICATED_COMPONENTS: [field: string, component: string, blockEntities: string[]][] = [
  ['patterns', 'banner_patterns', ['banner']],
  ['bees', 'bees', ['beehive']],
  ['sherds', 'pot_decorations', ['decorated_pot']],
  ['note_block_sound', 'note_block_sound', ['skull']],
];

interface ConvertedBlockEntity {
  components: DataObject;
  /** Data that is not used by the item and therefore remains custom data. */
  rest?: DataObject;
}

/** Converts the former `BlockEntityTag` of an item. */
export function convertBlockEntityTag(
  tag: DataObject,
  item: string | undefined,
  usage: Usage,
): ConvertedBlockEntity {
  const placed = item && blockEntityOf(item);
  if (item !== undefined && placed === undefined) return { components: {}, rest: tag };

  const type = placed && withoutDefaultNamespace(placed);
  const { id, ...data } = tag;
  const components: DataObject = {};
  const take = (field: string, component: string, convert?: (value: DataValue) => DataValue) => {
    const value = data[field];
    if (value === undefined) return;
    components[`minecraft:${component}`] = convert ? convert(value) : value;
    delete data[field];
  };

  for (const [field, component, blockEntities] of DEDICATED_COMPONENTS) {
    if (type === undefined || blockEntities.includes(type)) take(field, component);
  }
  if (type === undefined || CONTAINERS.includes(type)) {
    take('Items', 'container', (items) => toContainer(items, usage));
  }
  if (item === undefined || item === 'shield') {
    take('Base', 'base_color', (color) => DYE_COLORS[asNumber(color) ?? 0] ?? 'white');
  }
  take('Lock', 'lock');
  takeLootTable(data, components);

  if (Object.keys(data).length === 0) return { components };
  const blockEntity = id ?? placed;
  if (blockEntity === undefined && !usage.isPattern) {
    usage.report.unsupported(
      '`BlockEntityTag` became the component `block_entity_data`, which needs the `id` of the block entity. Add it to the data.',
    );
    return { components, rest: data };
  }
  const named = usage.isPattern ? data : { id: blockEntity, ...data };
  return { components: { ...components, 'minecraft:block_entity_data': named } };
}

function takeLootTable(data: DataObject, components: DataObject): void {
  const { LootTable, LootTableSeed } = data;
  if (LootTable === undefined) return;
  delete data.LootTable;
  delete data.LootTableSeed;
  components['minecraft:container_loot'] = {
    loot_table: LootTable,
    ...(LootTableSeed === undefined ? {} : { seed: LootTableSeed }),
  };
}

/**
 * `[{Slot:0b,id:"stone",count:1}]` becomes `[{slot:0,item:{id:"stone",count:1}}]`. Items without a
 * slot were in the first one.
 */
function toContainer(items: DataValue, { isPattern }: Usage): DataValue {
  if (!Array.isArray(items)) return items;
  return items.filter(isObject).map(({ Slot, ...item }) => ({
    ...(Slot === undefined && isPattern ? {} : { slot: toInteger(Slot ?? 0) }),
    ...(Object.keys(item).length === 0 ? {} : { item }),
  }));
}
