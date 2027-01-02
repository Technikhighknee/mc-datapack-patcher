import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  type Usage,
  withNamespace,
} from '#patch-api';
import { fullId } from './identifiers.ts';
import { stringifySnbt, toInteger } from './snbt.ts';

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
export function testItemWithPredicate(tag: DataObject, usage: Usage): void {
  const holder = usage.parents.at(-1)?.value;
  const slot = holder && findSlot(holder, usage);
  if (!usage.isPattern || !usage.checkInstead) return;
  if (!slot) {
    testUsualLevels(tag, usage);
    return;
  }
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
  // The game does not store the default, but predicates know it. Other items have no damage at all.
  if (tag.Damage !== undefined && asNumber(tag.Damage) === 0) {
    predicates['minecraft:damage'] = { damage: 0 };
    delete tag.Damage;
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

/** Nobody reaches higher levels without commands. Predicates can only compare data exactly. */
const USUAL_LEVELS = Array.from({ length: 10 }, (_, index) => index + 1);

/** Predicates do not know slots of items such as those of trades, but can compare each level. */
function testUsualLevels(tag: DataObject, { parents, checkInstead, report }: Usage): void {
  const [entity, item] = [parents[0]?.value, parents.at(-1)?.value];
  const path = entity && item && findPathTo(entity, item);
  if (!path || !checkInstead) return;
  for (const [property, component] of Object.entries(TESTS)) {
    const entries = tag[property];
    if (!Array.isArray(entries)) continue;
    const isOpen = (entry: DataValue): entry is DataObject =>
      isObject(entry) && lacksLevel(entry) && typeof entry.id === 'string';
    const open = entries.filter(isOpen);
    if (open.length === 0) continue;
    for (const { id } of open) {
      checkInstead({
        condition: 'minecraft:any_of',
        terms: USUAL_LEVELS.map((level) => {
          const components = { [component]: { levels: { [fullId(id as string)]: level } } };
          const nbt = path.reduceRight<DataValue>(
            (inner, key) => (key === 0 ? [inner] : { [key]: inner }),
            { components },
          );
          return {
            condition: 'minecraft:entity_properties',
            entity: 'this',
            predicate: { nbt: stringifySnbt(nbt) },
          };
        }),
      });
    }
    const rest = entries.filter((entry) => !isOpen(entry));
    if (rest.length > 0) tag[property] = rest;
    else delete tag[property];
    report.warning(
      'This test accepted any level of an enchantment. Data can only be compared with exact levels now, so it accepts the levels 1 to 10. Higher ones only exist if commands create them.',
    );
  }
}

/** The properties that lead to an object. Positions in lists do not matter for tests. */
function findPathTo(value: DataValue, target: DataObject): (string | 0)[] | undefined {
  if (value === target) return [];
  const children: [string | 0, DataValue | undefined][] = Array.isArray(value)
    ? value.map((entry) => [0, entry])
    : isObject(value)
      ? Object.entries(value)
      : [];
  for (const [key, child] of children) {
    const path = child === undefined ? undefined : findPathTo(child, target);
    if (path) return [key, ...path];
  }
  return undefined;
}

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
