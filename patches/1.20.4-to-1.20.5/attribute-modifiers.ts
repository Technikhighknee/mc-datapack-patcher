import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  type Usage,
} from '#patch-api';
import { ATTRIBUTE_OPERATIONS, fullId } from './identifiers.ts';
import { isMacro } from './snbt.ts';

/** Attack damage and attack speed of tools and weapons, from the item report of the game. */
const WEAPON_ATTRIBUTES: Record<string, [damage: number, speed: number]> = {
  diamond_axe: [8, -3],
  diamond_hoe: [0, 0],
  diamond_pickaxe: [4, -2.8],
  diamond_shovel: [4.5, -3],
  diamond_sword: [6, -2.4],
  golden_axe: [6, -3],
  golden_hoe: [0, -3],
  golden_pickaxe: [1, -2.8],
  golden_shovel: [1.5, -3],
  golden_sword: [3, -2.4],
  iron_axe: [8, -3.1],
  iron_hoe: [0, -1],
  iron_pickaxe: [3, -2.8],
  iron_shovel: [3.5, -3],
  iron_sword: [5, -2.4],
  netherite_axe: [9, -3],
  netherite_hoe: [0, 0],
  netherite_pickaxe: [5, -2.8],
  netherite_shovel: [5.5, -3],
  netherite_sword: [7, -2.4],
  stone_axe: [8, -3.2],
  stone_hoe: [0, -2],
  stone_pickaxe: [2, -2.8],
  stone_shovel: [2.5, -3],
  stone_sword: [4, -2.4],
  trident: [8, -2.9],
  wooden_axe: [6, -3.2],
  wooden_hoe: [0, -3],
  wooden_pickaxe: [1, -2.8],
  wooden_shovel: [1.5, -3],
  wooden_sword: [3, -2.4],
};
const ATTACK_DAMAGE_UUID = '[I;-885041709,1683771192,-1533567981,-1556236849]';
const ATTACK_SPEED_UUID = '[I;-98353636,1098926181,-1340359474,-1752847197]';

/** Any identifier that is not used by the game. */
const NO_ARMOR_UUID = '[I;1685352801,1634755955,1952542819,1751478626]';
/** Prevents that armor gets its default attributes. */
export const NO_ATTRIBUTES: DataValue[] = [
  {
    type: 'minecraft:generic.armor',
    uuid: new Literal(NO_ARMOR_UUID),
    name: 'No armor',
    amount: 0,
    operation: 'add_value',
  },
];
const ARMOR = /_(?:helmet|chestplate|leggings|boots)$/;

/**
 * Converts the list `AttributeModifiers` of an item. Returns undefined if the item keeps its
 * default attributes.
 */
export function convertAttributeModifiers(
  modifiers: DataValue[] | undefined,
  { item, isHidden }: { item: string | undefined; isHidden: boolean },
  usage: Usage,
): DataValue[] | undefined {
  if (usage.isPattern) {
    if (!modifiers || modifiers.length === 0) return undefined;
    return modifiers.map((modifier) => convertAttributeModifier(modifier, usage));
  }
  if (!modifiers) return isHidden ? defaultModifiers(item, usage) : undefined;
  const converted = modifiers
    .filter(hasEffect)
    .map((modifier) => convertAttributeModifier(modifier, usage));
  if (converted.length === 0 && item !== undefined && ARMOR.test(item)) {
    // Armor with an empty list has its default attributes now, unlike tools and weapons.
    return NO_ATTRIBUTES;
  }
  return converted;
}

/** The game ignored incomplete modifiers and now rejects the item. */
function hasEffect(modifier: DataValue): boolean {
  return (
    isObject(modifier) && modifier.UUID !== undefined && typeof modifier.AttributeName === 'string'
  );
}

/**
 * Hiding attributes requires a list of attributes. An empty list removes the default attributes of
 * tools and weapons, but not those of armor.
 */
function defaultModifiers(item: string | undefined, { report }: Usage): DataValue[] | undefined {
  if (item === undefined) {
    report.warning(
      'The attributes of this item are no longer hidden, because that depends on the item. Set `attribute_modifiers` with `show_in_tooltip:false` and the attributes of the item.',
    );
    return undefined;
  }
  if (!Object.hasOwn(WEAPON_ATTRIBUTES, item)) return [];
  const [damage, speed] = WEAPON_ATTRIBUTES[item]!;
  const name = item.endsWith('_sword') ? 'Weapon modifier' : 'Tool modifier';
  const common = { name, operation: 'add_value', slot: 'mainhand' };
  return [
    {
      type: 'minecraft:generic.attack_damage',
      uuid: new Literal(ATTACK_DAMAGE_UUID),
      amount: damage,
      ...common,
    },
    {
      type: 'minecraft:generic.attack_speed',
      uuid: new Literal(ATTACK_SPEED_UUID),
      // The game stores the speed with the precision of a float.
      amount: Math.fround(speed),
      ...common,
    },
  ];
}

export function convertAttributeModifier(modifier: DataValue, usage: Usage): DataValue {
  if (!isObject(modifier)) return modifier;
  const { AttributeName, Name, Amount, Operation, UUID, Slot } = modifier;
  const { isPattern, report } = usage;
  const converted: DataObject = {};
  if (typeof AttributeName === 'string') {
    converted.type = fullId(AttributeName);
  }
  if (UUID !== undefined) converted.uuid = UUID;
  else if (!isPattern) {
    report.unsupported(
      'Attribute modifiers without a `UUID` had no effect and are now an error. Add a unique `uuid` such as `[I;1,2,3,4]`, or remove the modifier.',
    );
  }
  if (Name !== undefined || !isPattern) converted.name = Name ?? '';
  if (Amount !== undefined || !isPattern) converted.amount = Amount ?? 0;
  if (Operation !== undefined || !isPattern) {
    const operation = ATTRIBUTE_OPERATIONS[asNumber(Operation) ?? 0];
    if (isMacro(Operation)) {
      report.unsupported(
        'Attribute operations are now names such as `add_value`, so the macro argument must contain a name instead of a number.',
      );
    }
    converted.operation = isMacro(Operation) ? Operation : (operation ?? 'add_value');
  }
  if (Slot !== undefined) converted.slot = Slot;
  return converted;
}
