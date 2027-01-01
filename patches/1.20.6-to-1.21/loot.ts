import { asNumber, type Change, type DataObject, renameKey, type } from '#patch-api';

export const LOOT_CHANGES: Change[] = [
  {
    title: 'Loot tables call the attacker `attacker` instead of `killer`',
    at: [type('EntityTarget'), type('NbtProviderSource')],
    rename: {
      killer: 'attacker',
      direct_killer: 'direct_attacker',
      killer_player: 'attacking_player',
    },
  },
  {
    title: 'The loot function `copy_name` has new names for the attacker',
    at: type('CopyNameSource'),
    rename: { killer: 'attacking_entity', killer_player: 'last_damage_player' },
  },
  {
    title: 'The loot function `looting_enchant` is called `enchanted_count_increase`',
    at: type('LootingEnchant'),
    update: (lootFunction) => {
      lootFunction.function = 'minecraft:enchanted_count_increase';
      lootFunction.enchantment = 'minecraft:looting';
    },
  },
  {
    title: 'The loot function `enchant_randomly` has `options` instead of `enchantments`',
    at: type('EnchantRandomly'),
    update: convertEnchantRandomly,
  },
  {
    title: 'The loot function `enchant_with_levels` has `options` instead of `treasure`',
    at: type('EnchantWithLevels'),
    update: (lootFunction) => {
      // Without `options`, the new version would also pick enchantments that were never available.
      const isTreasure = lootFunction.treasure === true;
      delete lootFunction.treasure;
      lootFunction.options = isTreasure
        ? '#minecraft:on_random_loot'
        : '#minecraft:in_enchanting_table';
    },
  },
  {
    title:
      'The condition `random_chance_with_looting` is called `random_chance_with_enchanted_bonus`',
    at: type('RandomChanceWithLooting'),
    update: convertLootingChance,
  },
  {
    title: 'Enchantment predicates accept several `enchantments`',
    at: type('EnchantmentPredicate'),
    rename: { enchantment: 'enchantments' },
  },
  {
    title: 'Player predicates accept a list of game modes',
    at: type('PlayerPredicate'),
    values: { gamemode: { convert: (mode) => (Array.isArray(mode) ? mode : [mode]) } },
  },
];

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
