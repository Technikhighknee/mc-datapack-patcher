/** Fields of entities and block entities that hold item stacks. */
export const ITEM_FIELDS = new Set([
  'ArmorItem',
  'ArmorItems',
  'Book',
  'DecorItem',
  'EnderItems',
  'FireworksItem',
  'HandItems',
  'Inventory',
  'Item',
  'Items',
  'RecordItem',
  'SaddleItem',
  'SelectedItem',
  'buy',
  'buyB',
  'item',
  'sell',
]);

/** Fields with a block position, which is now a list. */
export const POSITION_FIELDS: Record<string, string> = {
  BeamTarget: 'beam_target',
  ExitPortal: 'exit_portal',
  FlowerPos: 'flower_pos',
  HivePos: 'hive_pos',
  Leash: 'leash',
  PatrolTarget: 'patrol_target',
  WanderTarget: 'wander_target',
};

export const RENAMED_FIELDS: Record<string, string> = {
  ...POSITION_FIELDS,
  ArmorItem: 'body_armor_item',
  DecorItem: 'body_armor_item',
};

export const REMOVED_POTION_MESSAGE =
  'The potion fields of entities were removed. Use `potion_contents` for area effect clouds, and the item for arrows: `item.components."minecraft:potion_contents"`.';
