import { asNumber, type DataObject, isSameId, renameKey } from '#patch-api';

const ENTITY_TARGETS: Record<string, string> = {
  killer: 'attacker',
  direct_killer: 'direct_attacker',
  killer_player: 'attacking_player',
};

const COPY_NAME_SOURCES: Record<string, string> = {
  killer: 'attacking_entity',
  killer_player: 'last_damage_player',
};

/** Converts a loot function, loot condition or number provider. */
export function convertLootObject(object: DataObject): void {
  if (isSameId(object.function, 'copy_name')) {
    renameValue(object, 'source', COPY_NAME_SOURCES);
  } else {
    for (const property of ['entity', 'source', 'target']) {
      renameValue(object, property, ENTITY_TARGETS);
    }
  }

  if (isSameId(object.function, 'looting_enchant')) {
    object.function = 'minecraft:enchanted_count_increase';
    object.enchantment = 'minecraft:looting';
  }
  if (isSameId(object.function, 'enchant_randomly')) convertEnchantRandomly(object);
  if (isSameId(object.function, 'enchant_with_levels')) {
    // Without `options`, the new version would also pick enchantments that were never available.
    const isTreasure = object.treasure === true;
    delete object.treasure;
    object.options = isTreasure ? '#minecraft:on_random_loot' : '#minecraft:in_enchanting_table';
  }
  if (isSameId(object.condition, 'random_chance_with_looting')) convertLootingChance(object);
}

function convertEnchantRandomly(lootFunction: DataObject): void {
  const enchantments = lootFunction.enchantments;
  const isExplicit = Array.isArray(enchantments)
    ? enchantments.length > 0
    : enchantments !== undefined;
  if (isExplicit) {
    renameKey(lootFunction, 'enchantments', 'options');
    // Explicit lists were never filtered by compatibility. The new default is to filter them.
    lootFunction.only_compatible = false;
  } else {
    delete lootFunction.enchantments;
    lootFunction.options = '#minecraft:on_random_loot';
  }
}

function convertLootingChance(condition: DataObject): void {
  const chance = asNumber(condition.chance) ?? 0;
  const multiplier = asNumber(condition.looting_multiplier) ?? 0;
  delete condition.chance;
  delete condition.looting_multiplier;
  condition.condition = 'minecraft:random_chance_with_enchanted_bonus';
  condition.enchantment = 'minecraft:looting';
  condition.unenchanted_chance = chance;
  condition.enchanted_chance = {
    type: 'minecraft:linear',
    // The game stores 32-bit floats, so this removes noise such as 0.034999999999999996.
    base: Number((chance + multiplier).toPrecision(7)),
    per_level_above_first: multiplier,
  };
}

function renameValue(object: DataObject, property: string, names: Record<string, string>): void {
  const value = object[property];
  if (typeof value === 'string' && Object.hasOwn(names, value)) object[property] = names[value];
}
