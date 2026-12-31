import { type DataObject, type DataValue, isObject, Literal, type Reporter } from '#patch-api';
import { asBoolean, type Place } from './game-data.ts';

export const HAND_SLOTS = ['mainhand', 'offhand'];
export const ARMOR_SLOTS = ['feet', 'legs', 'chest', 'head'];

/** Slots of the inventory of players that moved to `equipment`. */
export const INVENTORY_SLOTS: Record<number, string> = {
  100: 'feet',
  101: 'legs',
  102: 'chest',
  103: 'head',
  [-106]: 'offhand',
};

/** The type of armor items, for tests that do not mention the slot. */
const ARMOR_ITEMS: [slot: string, pattern: RegExp][] = [
  ['head', /(?:_helmet|_head|_skull|carved_pumpkin)$/],
  ['chest', /(?:_chestplate|elytra)$/],
  ['legs', /_leggings$/],
  ['feet', /_boots$/],
];

/** Combines the former equipment fields of an entity in `equipment` and `drop_chances`. */
export function convertEquipment(entity: DataObject, place: Place, report: Reporter): void {
  const equipment: DataObject = {};
  const dropChances: DataObject = {};
  const isArmorStand = place.entityType === 'armor_stand';

  const convertItems = (field: string, chanceField: string, slots: string[]) => {
    const items = entity[field];
    const chances = entity[chanceField];
    if (items !== undefined && !Array.isArray(items)) reportUnknownList(field, report);
    if (chances !== undefined && !Array.isArray(chances)) reportUnknownList(chanceField, report);
    if (Array.isArray(items) && canConvertItems(field, items, place, report)) {
      delete entity[field];
      for (const [index, item] of items.entries()) {
        const slot = place.mode === 'match' ? matchedSlot(items, index, slots) : slots[index];
        if (slot !== undefined && !isEmpty(item)) equipment[slot] = item;
      }
    }
    if (Array.isArray(chances)) {
      delete entity[chanceField];
      for (const [index, chance] of chances.entries()) {
        if (slots[index] !== undefined) dropChances[slots[index]] = chance;
      }
    } else if (place.mode === 'create' && !isArmorStand) {
      // Without the old field, equipment was never dropped. Now it is by default.
      for (const slot of slots) if (slot in equipment) dropChances[slot] = number('0.0', place);
    }
  };
  convertItems('HandItems', 'HandDropChances', HAND_SLOTS);
  convertItems('ArmorItems', 'ArmorDropChances', ARMOR_SLOTS);

  if (entity.body_armor_item !== undefined) {
    if (!isEmpty(entity.body_armor_item)) equipment.body = entity.body_armor_item;
    delete entity.body_armor_item;
    if (place.mode === 'create' && 'body' in equipment) dropChances.body = number('0.0', place);
  }
  if (entity.body_armor_drop_chance !== undefined) {
    dropChances.body = entity.body_armor_drop_chance;
    delete entity.body_armor_drop_chance;
  }
  convertSaddle(entity, equipment, place, report);
  // Saddles were always dropped. Now they follow the same rules as other equipment.
  if ('saddle' in equipment && place.mode !== 'match') dropChances.saddle = number('2.0', place);
  if (place.mode === 'match') moveEquipmentFromInventory(entity, equipment);

  addTo(entity, 'equipment', equipment);
  addTo(entity, 'drop_chances', dropChances);
}

function reportUnknownList(field: string, report: Reporter): void {
  report.unsupported(
    `\`${field}\` was replaced by \`equipment\` and \`drop_chances\`, which have one property per slot, such as \`mainhand\` or \`head\`. Write each slot separately.`,
  );
}

function canConvertItems(
  field: string,
  items: DataValue[],
  place: Place,
  report: Reporter,
): boolean {
  if (place.mode === 'update') {
    if (items.every(isEmpty)) {
      report.unsupported(
        `\`${field}\` was replaced by \`equipment\`, which cannot remove items by merging. Use \`/item replace entity ... with air\` instead.`,
      );
      return false;
    }
    if (place.component === undefined) {
      report.warning(
        `\`${field}\` was converted to \`equipment\`, which keeps other equipment and the components of items that are not overwritten. Use \`/item replace entity\` if items must be replaced completely.`,
      );
    }
  }
  if (place.mode === 'match' && items.some((item) => !isEmpty(item))) {
    if (field === 'ArmorItems' && items.some((_, i) => !matchedSlot(items, i, ARMOR_SLOTS))) {
      report.unsupported(
        'This test for `ArmorItems` does not state the slot. Test for a slot of `equipment` instead: `head`, `chest`, `legs` or `feet`.',
      );
      return false;
    }
    if (field === 'HandItems') {
      report.warning(
        '`HandItems` matched items in any hand. The converted test requires them in the exact hand.',
      );
    }
  }
  return true;
}

/** Tests ignored the order of the list, so the item is a better hint than its position. */
function matchedSlot(items: DataValue[], index: number, slots: string[]): string | undefined {
  const item = items[index];
  if (slots === HAND_SLOTS) return slots[index];
  const id = isObject(item) && typeof item.id === 'string' ? item.id : '';
  const slot = ARMOR_ITEMS.find(([, pattern]) => pattern.test(id))?.[0];
  return slot ?? (items.length === slots.length ? slots[index] : undefined);
}

function convertSaddle(
  entity: DataObject,
  equipment: DataObject,
  { mode }: Place,
  report: Reporter,
): void {
  if (entity.SaddleItem !== undefined) {
    if (!isEmpty(entity.SaddleItem)) equipment.saddle = entity.SaddleItem;
    delete entity.SaddleItem;
  }
  if (entity.Saddle === undefined) return;
  const hasSaddle = asBoolean(entity.Saddle);
  if (hasSaddle === undefined || (!hasSaddle && mode !== 'create')) {
    report.unsupported(
      '`Saddle` was replaced by the item in `equipment.saddle`. Use `/item replace entity ... saddle` to change it, or `execute if items entity ... saddle` to test it.',
    );
    return;
  }
  delete entity.Saddle;
  if (!hasSaddle) return;
  equipment.saddle = { id: 'minecraft:saddle' };
  if (mode !== 'match') equipment.saddle.count = 1;
}

/** Tests such as `nbt={Inventory:[{Slot:103b,id:"minecraft:diamond_helmet"}]}`. */
function moveEquipmentFromInventory(entity: DataObject, equipment: DataObject): void {
  if (!Array.isArray(entity.Inventory)) return;
  entity.Inventory = entity.Inventory.filter((item) => {
    const slot = isObject(item) ? equipmentSlotOf(item) : undefined;
    if (!isObject(item) || slot === undefined) return true;
    const { Slot: _, ...rest } = item;
    equipment[slot] = rest;
    return false;
  });
  if (entity.Inventory.length === 0) delete entity.Inventory;
}

/** The equipment slot of an item in the inventory of a player, if it has one. */
export function equipmentSlotOf(item: DataObject): string | undefined {
  const slot = item.Slot;
  if (typeof slot !== 'number' && !(slot instanceof Literal)) return undefined;
  return INVENTORY_SLOTS[Number.parseInt(slot instanceof Literal ? slot.text : String(slot), 10)];
}

function addTo(entity: DataObject, property: string, values: DataObject): void {
  if (Object.keys(values).length === 0) return;
  const existing = entity[property];
  entity[property] = isObject(existing) ? { ...values, ...existing } : values;
}

function isEmpty(item: DataValue): boolean {
  return isObject(item) && Object.keys(item).length === 0;
}

function number(text: string, place: Place): DataValue {
  return place.isFile ? Number(text) : new Literal(`${text}f`);
}
