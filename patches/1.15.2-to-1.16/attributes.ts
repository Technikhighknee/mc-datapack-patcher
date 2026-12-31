import {
  type Command,
  createIdMapper,
  type DataObject,
  isObject,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { dataPathIndexes } from './paths.ts';

const RENAMED = {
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

const renameAttribute = createIdMapper(RENAMED);

/**
 * Entities store attributes with their namespace, so data conditions only match names that
 * include it.
 */
function entityAttribute(name: string): string {
  const id = renameAttribute(name) ?? name;
  return ATTRIBUTES.includes(withoutDefaultNamespace(id)) ? withNamespace(id) : id;
}

export function convertAttributeData(compound: DataObject): void {
  const { AttributeName, Attributes, Name, Base } = compound;
  if (typeof AttributeName === 'string') {
    compound.AttributeName = renameAttribute(AttributeName) ?? AttributeName;
  }
  if (typeof Name === 'string' && Base !== undefined) compound.Name = entityAttribute(Name);
  for (const attribute of Array.isArray(Attributes) ? Attributes : []) {
    if (isObject(attribute) && typeof attribute.Name === 'string') {
      attribute.Name = entityAttribute(attribute.Name);
    }
  }
}

/** Converts paths such as `Attributes[{Name:"generic.maxHealth"}].Base`. */
export function convertAttributePaths(command: Command): void {
  for (const index of dataPathIndexes(command)) {
    command.args[index] = command.args[index]!.replace(
      /\b((?:Name|AttributeName)\s*:\s*["']?)([a-z]+\.[a-zA-Z]+)/g,
      (_, prefix: string, name: string) =>
        prefix +
        (prefix.startsWith('Attribute') ? (renameAttribute(name) ?? name) : entityAttribute(name)),
    );
  }
}

export function convertSetAttributes(lootFunction: DataObject): void {
  const { modifiers } = lootFunction;
  for (const modifier of Array.isArray(modifiers) ? modifiers : []) {
    if (isObject(modifier) && typeof modifier.attribute === 'string') {
      modifier.attribute = renameAttribute(modifier.attribute) ?? modifier.attribute;
    }
  }
}
