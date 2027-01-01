import {
  type Change,
  type DataValue,
  type,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';

const RENAMED: Record<string, string> = {
  'generic.maxHealth': 'generic.max_health',
  'generic.followRange': 'generic.follow_range',
  'generic.knockbackResistance': 'generic.knockback_resistance',
  'generic.movementSpeed': 'generic.movement_speed',
  'generic.flyingSpeed': 'generic.flying_speed',
  'generic.attackDamage': 'generic.attack_damage',
  'generic.attackKnockback': 'generic.attack_knockback',
  'generic.attackSpeed': 'generic.attack_speed',
  'generic.armorToughness': 'generic.armor_toughness',
  'horse.jumpStrength': 'horse.jump_strength',
  'zombie.spawnReinforcements': 'zombie.spawn_reinforcements',
};

const ATTRIBUTES = [...Object.values(RENAMED), 'generic.armor', 'generic.luck'];

const rename = (name: DataValue): DataValue =>
  typeof name === 'string' ? (RENAMED[name] ?? name) : name;

/**
 * Entities store attributes with their namespace, so data conditions only match names that
 * include it.
 */
function renameOfEntity(name: DataValue): DataValue {
  const id = rename(name);
  const isKnown = typeof id === 'string' && ATTRIBUTES.includes(withoutDefaultNamespace(id));
  return isKnown ? withNamespace(id) : id;
}

export const attributeChanges: Change[] = [
  {
    title: 'The attributes of entities were renamed',
    at: type('Attribute'),
    values: { Name: { convert: renameOfEntity } },
    mentions: [...Object.keys(RENAMED), ...ATTRIBUTES],
  },
  {
    title: 'The attributes of items were renamed',
    at: type('AttributeModifier'),
    values: { AttributeName: { convert: rename } },
  },
  {
    title: 'The attributes of `set_attributes` were renamed',
    at: type('AttributeModifier'),
    values: { attribute: { convert: rename } },
  },
];
