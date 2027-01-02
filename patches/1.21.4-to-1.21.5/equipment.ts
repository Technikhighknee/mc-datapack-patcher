import {
  type Change,
  type DataObject,
  type DataValue,
  entity,
  isObject,
  isTrue,
  Literal,
  type MovedEntry,
  replaceProperties,
  stringifySnbt,
  type,
  type Usage,
} from '#patch-api';
import { isStoredInItem } from './usage.ts';

const HAND_SLOTS = ['mainhand', 'offhand'];
const ARMOR_SLOTS = ['feet', 'legs', 'chest', 'head'];

/** Slots of the inventory of players that moved to `equipment`. */
const INVENTORY_SLOTS: Record<number, string> = {
  100: 'feet',
  101: 'legs',
  102: 'chest',
  103: 'head',
  [-106]: 'offhand',
};

/** The items for each armor slot, for tests that do not mention the slot. */
const ARMOR_ITEMS: Record<string, RegExp> = {
  head: /(?:_helmet|_head|_skull|carved_pumpkin)$/,
  chest: /(?:_chestplate|elytra)$/,
  legs: /_leggings$/,
  feet: /_boots$/,
};

const entriesIn = (name: string, slots: string[]) => ({
  entries: slots.map((slot) => `${name}.${slot}`),
});

export const EQUIPMENT_CHANGES: Change[] = [
  {
    title: 'Equipment is combined in `equipment` and `drop_chances`',
    at: [type('MobBase'), type('ArmorStand')],
    update: combineEquipment,
    paths: {
      HandItems: entriesIn('equipment', HAND_SLOTS),
      ArmorItems: entriesIn('equipment', ARMOR_SLOTS),
      HandDropChances: entriesIn('drop_chances', HAND_SLOTS),
      ArmorDropChances: entriesIn('drop_chances', ARMOR_SLOTS),
    },
    mentions: [
      'HandItems',
      'HandDropChances',
      'ArmorItems',
      'ArmorDropChances',
      'body_armor_item',
      'body_armor_drop_chance',
      'SaddleItem',
      'Saddle',
    ],
  },
  {
    title: 'The `Inventory` of players no longer contains armor and the item in the offhand',
    // Only players have such slots, so it does not matter whether the command tells the type.
    at: type('EntityBase'),
    update: moveEquipmentFromInventory,
    mentions: ['Inventory'],
  },
  {
    title: 'Copies and tests of the `Inventory` of players include `equipment`',
    at: entity('player'),
    paths: {
      Inventory: {
        movedEntries: Object.entries(INVENTORY_SLOTS).map(
          ([slot, name]): MovedEntry => ({
            path: `equipment.${name}`,
            identity: { Slot: new Literal(`${slot}b`) },
            canMatch: ({ id }) =>
              name === 'offhand' || typeof id !== 'string' || ARMOR_ITEMS[name]!.test(id),
          }),
        ),
      },
    },
    mentions: ['Inventory'],
  },
];

function combineEquipment(entity: DataObject, usage: Usage): void {
  const equipment: DataObject = {};
  const dropChances: DataObject = {};
  const isNew = !usage.isPattern && !usage.isPartial && !isStoredInItem(usage);

  combineLists(entity, ['HandItems', 'HandDropChances'], HAND_SLOTS, usage, equipment, dropChances);
  combineLists(
    entity,
    ['ArmorItems', 'ArmorDropChances'],
    ARMOR_SLOTS,
    usage,
    equipment,
    dropChances,
  );
  if (isNew) {
    // Without the old lists, equipment was never dropped. Now it is by default.
    for (const slot of Object.keys(equipment)) dropChances[slot] ??= number('0.0', usage);
  }
  if (entity.body_armor_item !== undefined) {
    replaceItem(entity.body_armor_item, 'body', usage, equipment);
    if (isNew && 'body' in equipment) dropChances.body = number('0.0', usage);
    delete entity.body_armor_item;
  }
  if (entity.body_armor_drop_chance !== undefined) {
    dropChances.body = entity.body_armor_drop_chance;
    delete entity.body_armor_drop_chance;
  }
  combineSaddle(entity, usage, equipment);
  // Saddles were always dropped. Now they follow the same rules as other equipment.
  if ('saddle' in equipment && !usage.isPattern) {
    dropChances.saddle = number('2.0', usage);
    if (usage.isExample) {
      usage.report.warning(
        'Saddles were always dropped. Now they are only dropped for certain if `drop_chances.saddle` is at least 2.',
      );
    }
  }
  addTo(entity, 'equipment', equipment);
  // An armor stand always drops its equipment and has no such property.
  if (!usage.isA?.('ArmorStand')) addTo(entity, 'drop_chances', dropChances);
}

function combineLists(
  entity: DataObject,
  [itemsField, chancesField]: [items: string, chances: string],
  slots: string[],
  usage: Usage,
  equipment: DataObject,
  dropChances: DataObject,
): void {
  const { [itemsField]: items, [chancesField]: chances } = entity;
  for (const [field, value] of [[itemsField, items] as const, [chancesField, chances] as const]) {
    if (value === undefined || Array.isArray(value)) continue;
    usage.report.unsupported(
      `\`${field}\` was replaced by \`equipment\` and \`drop_chances\`, which have one property per slot, such as \`mainhand\` or \`head\`. Write each slot separately.`,
    );
    return;
  }
  if (Array.isArray(items)) {
    if (testAnySlot(entity, itemsField, items, slots, usage)) return;
    const slotOf = (index: number) =>
      usage.isPattern && !usage.isExample ? matchedSlot(items, index, slots) : slots[index];
    if (items.some((item, index) => !isEmpty(item) && slotOf(index) === undefined)) {
      usage.report.unsupported(
        'This test for `ArmorItems` does not state the slot. Test for a slot of `equipment` instead: `head`, `chest`, `legs` or `feet`.',
      );
      return;
    }
    if (usage.isPartial && !clearSlots(itemsField, items, slots, usage)) return;
    delete entity[itemsField];
    for (const [index, item] of items.entries()) {
      const slot = slotOf(index);
      if (slot !== undefined && !isEmpty(item)) equipment[slot] = item;
    }
    if (usage.isPattern && !usage.isExample && slots === HAND_SLOTS && items.length < 2) {
      usage.report.warning(
        '`HandItems` matched items in any hand. The converted test requires them in the exact hand.',
      );
    }
  }
  if (Array.isArray(chances)) {
    delete entity[chancesField];
    for (const [index, chance] of chances.entries()) {
      if (slots[index] !== undefined && !isEmpty(chance)) dropChances[slots[index]] = chance;
    }
  }
}

/**
 * Tests accepted an item at any position of the old lists. Now every slot has its own property, so
 * only a predicate can ask for all of them. The item itself often tells its slot, though.
 */
function testAnySlot(
  entity: DataObject,
  field: string,
  items: DataValue[],
  slots: string[],
  { isPattern, checkInstead }: Usage,
): boolean {
  if (!isPattern || !checkInstead) return false;
  const tested = items.filter((item) => !isEmpty(item));
  const needsSlot = tested.some(
    (item) => matchedSlot(items, items.indexOf(item), slots) === undefined,
  );
  if (slots !== HAND_SLOTS && !needsSlot) return false;
  delete entity[field];
  for (const item of tested) {
    checkInstead({
      condition: 'minecraft:any_of',
      terms: slots.map((slot) => hasData({ equipment: { [slot]: item } })),
    });
  }
  return true;
}

const hasData = (data: DataObject): DataObject => ({
  condition: 'minecraft:entity_properties',
  entity: 'this',
  predicate: { nbt: stringifySnbt(data) },
});

/** The old lists replaced all of their slots, while `equipment` keeps what is not mentioned. */
function clearSlots(field: string, items: DataValue[], slots: string[], usage: Usage): boolean {
  const areCleared = slots.map((slot) =>
    usage.runFirst?.(`data remove entity @s equipment.${slot}`),
  );
  if (areCleared.every((isCleared) => isCleared)) return true;
  if (items.every(isEmpty)) {
    usage.report.unsupported(
      `\`${field}\` was replaced by \`equipment\`, which cannot remove items by merging. Use \`/item replace entity ... with air\` instead.`,
    );
    return false;
  }
  usage.report.warning(
    `\`${field}\` was converted to \`equipment\`, which keeps other equipment and the components of items that are not overwritten. Use \`/item replace entity\` if items must be replaced completely.`,
  );
  return true;
}

function replaceItem(item: DataValue, slot: string, usage: Usage, equipment: DataObject): void {
  if (usage.isPartial) usage.runFirst?.(`data remove entity @s equipment.${slot}`);
  if (!isEmpty(item)) equipment[slot] = item;
}

/** Tests ignored the order of the list, so the item is a better hint than its position. */
function matchedSlot(items: DataValue[], index: number, slots: string[]): string | undefined {
  const item = items[index];
  if (slots === HAND_SLOTS) return slots[index];
  const id = isObject(item) && typeof item.id === 'string' ? item.id : '';
  const slot = Object.keys(ARMOR_ITEMS).find((name) => ARMOR_ITEMS[name]!.test(id));
  return slot ?? (items.length === slots.length ? slots[index] : undefined);
}

function combineSaddle(entity: DataObject, usage: Usage, equipment: DataObject): void {
  if (entity.SaddleItem !== undefined) {
    replaceItem(entity.SaddleItem, 'saddle', usage, equipment);
    delete entity.SaddleItem;
  }
  const { Saddle } = entity;
  if (Saddle === undefined) return;
  const isPlaceholder = Saddle instanceof Literal && Saddle.text.startsWith('$(');
  const hasSaddle = isTrue(Saddle);
  if (usage.isPattern && !isPlaceholder && !hasSaddle && usage.checkInstead) {
    delete entity.Saddle;
    usage.checkInstead({
      condition: 'minecraft:all_of',
      terms: [
        {
          condition: 'minecraft:entity_properties',
          entity: 'this',
          predicate: { type: ['minecraft:pig', 'minecraft:strider'] },
        },
        {
          condition: 'minecraft:inverted',
          term: hasData({ equipment: { saddle: { id: 'minecraft:saddle' } } }),
        },
      ],
    });
    return;
  }
  const canRemove = () =>
    !usage.isPartial || usage.runFirst?.('data remove entity @s equipment.saddle');
  if (isPlaceholder || (!hasSaddle && (usage.isPattern || !canRemove()))) {
    usage.report.unsupported(
      '`Saddle` was replaced by the item in `equipment.saddle`. Use `/item replace entity ... saddle` to change it, or `execute if items entity ... saddle` to test it.',
    );
    return;
  }
  delete entity.Saddle;
  if (!hasSaddle) return;
  equipment.saddle = { id: 'minecraft:saddle', ...(!usage.isPattern && { count: 1 }) };
}

/** Tests such as `nbt={Inventory:[{Slot:103b,id:"minecraft:diamond_helmet"}]}`. */
function moveEquipmentFromInventory(player: DataObject): void {
  const { Inventory: inventory } = player;
  if (!Array.isArray(inventory)) return;
  const equipment: DataObject = {};
  const rest = inventory.filter((item) => {
    const slot = isObject(item) ? equipmentSlotOf(item) : undefined;
    if (!isObject(item) || slot === undefined) return true;
    const { Slot: _, ...content } = item;
    equipment[slot] = content;
    return false;
  });
  if (Object.keys(equipment).length === 0) return;
  replaceProperties(
    player,
    Object.entries(player).flatMap(([key, value]): [string, DataValue | undefined][] => {
      if (key !== 'Inventory') return [[key, value]];
      return [...(rest.length > 0 ? [['Inventory', rest] as [string, DataValue]] : [])];
    }),
  );
  addTo(player, 'equipment', equipment);
}

function equipmentSlotOf({ Slot }: DataObject): string | undefined {
  if (typeof Slot !== 'number' && !(Slot instanceof Literal)) return undefined;
  return INVENTORY_SLOTS[Number.parseInt(Slot instanceof Literal ? Slot.text : String(Slot), 10)];
}

function addTo(entity: DataObject, property: string, values: DataObject): void {
  if (Object.keys(values).length === 0) return;
  const existing = entity[property];
  entity[property] = isObject(existing) ? { ...values, ...existing } : values;
}

function isEmpty(item: DataValue): boolean {
  return isObject(item) && Object.keys(item).length === 0;
}

function number(text: string, { isFile }: Usage): DataValue {
  return isFile ? Number(text) : new Literal(`${text}f`);
}
