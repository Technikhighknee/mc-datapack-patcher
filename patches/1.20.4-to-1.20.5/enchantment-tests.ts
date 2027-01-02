import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  type Usage,
  withNamespace,
} from '#patch-api';
import { fullId } from './identifiers.ts';
import { toInteger } from './snbt.ts';

const TESTS = {
  Enchantments: 'minecraft:enchantments',
  StoredEnchantments: 'minecraft:stored_enchantments',
};

const EQUIPMENT_SLOTS: Record<number, string> = {
  [-106]: 'weapon.offhand',
  100: 'armor.feet',
  101: 'armor.legs',
  102: 'armor.chest',
  103: 'armor.head',
};

/**
 * Selectors could ask for an enchantment of any level. Levels are values of a map now, so only a
 * predicate can do that. Everything else about the item stays in the `nbt` of the selector.
 */
export function testEnchantmentsWithPredicate(tag: DataObject, usage: Usage): void {
  const holder = usage.parents.at(-1)?.value;
  const slot = holder && findSlot(holder, usage);
  if (!slot || !usage.isPattern || !usage.checkInstead) return;
  const predicates: DataObject = {};
  for (const [property, predicate] of Object.entries(TESTS)) {
    const entries = tag[property];
    if (!Array.isArray(entries) || !entries.some(lacksLevel)) continue;
    if (!entries.every((entry) => isObject(entry) && typeof entry.id === 'string')) continue;
    predicates[predicate] = (entries as DataObject[]).map(({ id, lvl }) => ({
      enchantment: fullId(id as string),
      ...(lvl === undefined ? {} : { levels: toInteger(lvl) }),
    }));
    delete tag[property];
  }
  if (Object.keys(predicates).length === 0) return;
  usage.checkInstead({
    condition: 'minecraft:entity_properties',
    entity: 'this',
    predicate: { ...slot.entity, slots: { [slot.name]: { predicates } } },
  });
  if (Object.keys(tag).length > 0) return;
  // Items without any components do not store an empty object.
  for (const key of ['tag', 'components']) if (holder[key] === tag) delete holder[key];
}

const lacksLevel = (entry: DataValue) => isObject(entry) && entry.lvl === undefined;

/** Where the entity that the selector looks for has the item. */
function findSlot(
  item: DataObject,
  { parents }: Usage,
): { name: string; entity: DataObject } | undefined {
  const entity = parents[0]?.value;
  if (!entity || parents.length > 3) return undefined;
  const player = { type: withNamespace('player') };
  if (entity.SelectedItem === item) return { name: 'weapon.mainhand', entity: player };
  if (Array.isArray(entity.Inventory) && entity.Inventory.includes(item)) {
    const slot = asNumber(item.Slot);
    if (slot === undefined) return undefined;
    const name =
      EQUIPMENT_SLOTS[slot] ?? (slot >= 0 && slot < 36 ? `container.${slot}` : undefined);
    return name ? { name, entity: player } : undefined;
  }
  // The position in a test does not matter: the game accepts every entry of the list.
  const isIn = (list: DataValue | undefined) => Array.isArray(list) && list.includes(item);
  if (isIn(entity.HandItems)) return { name: 'weapon.*', entity: {} };
  return isIn(entity.ArmorItems) ? { name: 'armor.*', entity: {} } : undefined;
}
