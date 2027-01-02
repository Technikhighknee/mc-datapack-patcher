import {
  type Change,
  components,
  type DataObject,
  type DataValue,
  isObject,
  type Usage,
  withoutDefaultNamespace,
} from '#patch-api';

interface Armor {
  /** Armor points of helmet, chestplate, leggings, boots and animal armor. */
  points: Record<string, number>;
  toughness?: number;
  knockbackResistance?: number;
}

/** The default attributes of the items in the generated data of 1.21.2. 1.21.1 has the same. */
const ARMOR: Record<string, Armor> = {
  leather: { points: { helmet: 1, chestplate: 3, leggings: 2, boots: 1, horse_armor: 3 } },
  chainmail: { points: { helmet: 2, chestplate: 5, leggings: 4, boots: 1 } },
  iron: { points: { helmet: 2, chestplate: 6, leggings: 5, boots: 2, horse_armor: 5 } },
  golden: { points: { helmet: 2, chestplate: 5, leggings: 3, boots: 1, horse_armor: 7 } },
  diamond: {
    points: { helmet: 3, chestplate: 8, leggings: 6, boots: 3, horse_armor: 11 },
    toughness: 2,
  },
  netherite: {
    points: { helmet: 3, chestplate: 8, leggings: 6, boots: 3 },
    toughness: 3,
    knockbackResistance: 0.1,
  },
  turtle: { points: { helmet: 2 } },
  wolf: { points: { armor: 11 } },
};
const SLOTS: Record<string, string> = {
  helmet: 'head',
  chestplate: 'chest',
  leggings: 'legs',
  boots: 'feet',
};

export const armorChange: Change = {
  title: 'Armor with an empty list of attribute modifiers has no attributes',
  at: components(),
  updateComponents: (components, usage) => {
    const value = components.get('attribute_modifiers');
    const modifiers = isObject(value) ? value.modifiers : value;
    if (usage.isPattern || !Array.isArray(modifiers) || modifiers.length > 0) return;
    const item = findItem(usage);
    if (item === undefined) {
      usage.report.warning(
        'If this item is armor, the empty list of attribute modifiers now removes its protection. Before, such armor kept its default attributes. Write them into the list if it should keep them.',
      );
      return;
    }
    const attributes = defaultAttributes(item);
    if (!attributes) return;
    const isHidden = isObject(value) && value.show_in_tooltip !== undefined;
    if (isHidden) components.set('attribute_modifiers', { ...value, modifiers: attributes });
    else components.delete('attribute_modifiers');
  },
  mentions: ['attribute_modifiers'],
};

/** The item that has the components, or that a loot table creates before it sets them. */
function findItem({ parents }: Usage): string | undefined {
  for (const { value } of [...parents].reverse()) {
    const id = value.id ?? value.name ?? value.item;
    if (typeof id === 'string' && !id.includes('$(')) return withoutDefaultNamespace(id);
  }
  return undefined;
}

function defaultAttributes(item: string): DataValue[] | undefined {
  const [, material, piece] = /^([a-z]+)_(.+)$/.exec(item) ?? [];
  const armor = material === undefined ? undefined : ARMOR[material];
  const points = piece === undefined ? undefined : armor?.points[piece];
  if (!armor || points === undefined) return undefined;
  const slot = SLOTS[piece!] ?? 'body';
  const id = `minecraft:armor.${slot === 'body' ? 'body' : piece}`;
  const modifier = (type: string, amount: number): DataObject => ({
    type: `minecraft:${type}`,
    id,
    amount,
    operation: 'add_value',
    slot,
  });
  return [
    modifier('armor', points),
    modifier('armor_toughness', armor.toughness ?? 0),
    ...(armor.knockbackResistance
      ? [modifier('knockback_resistance', armor.knockbackResistance)]
      : []),
  ];
}
