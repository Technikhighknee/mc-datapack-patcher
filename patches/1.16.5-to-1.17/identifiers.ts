import { type Change, type DataValue, reference, type } from '#patch-api';

const RECIPES = {
  coal_from_blasting: 'coal_from_blasting_coal_ore',
  coal_from_smelting: 'coal_from_smelting_coal_ore',
  diamond_from_blasting: 'diamond_from_blasting_diamond_ore',
  diamond_from_smelting: 'diamond_from_smelting_diamond_ore',
  emerald_from_blasting: 'emerald_from_blasting_emerald_ore',
  emerald_from_smelting: 'emerald_from_smelting_emerald_ore',
  gold_ingot: 'gold_ingot_from_smelting_gold_ore',
  gold_ingot_from_blasting: 'gold_ingot_from_blasting_gold_ore',
  iron_ingot: 'iron_ingot_from_smelting_iron_ore',
  iron_ingot_from_blasting: 'iron_ingot_from_blasting_iron_ore',
  lapis_from_blasting: 'lapis_lazuli_from_blasting_lapis_ore',
  lapis_from_smelting: 'lapis_lazuli_from_smelting_lapis_ore',
  mossy_cobblestone: 'mossy_cobblestone_from_vine',
  mossy_stone_bricks: 'mossy_stone_bricks_from_vine',
  redstone_from_blasting: 'redstone_from_blasting_redstone_ore',
  redstone_from_smelting: 'redstone_from_smelting_redstone_ore',
};

/** The advancements that unlock the renamed recipes. */
function recipeAdvancements(): [string, string][] {
  return Object.entries(RECIPES).map(([from, to]) => {
    let folder = 'misc';
    if (from.startsWith('mossy')) folder = 'building_blocks';
    if (from.startsWith('redstone')) folder = 'redstone';
    return [`recipes/${folder}/${from}`, `recipes/${folder}/${to}`];
  });
}

const TRANSLATIONS: Record<string, string> = {
  'block.minecraft.grass_path': 'block.minecraft.dirt_path',
  'stat.minecraft.play_one_minute': 'stat.minecraft.play_time',
};

const translate = (key: DataValue): DataValue =>
  typeof key === 'string' ? (TRANSLATIONS[key] ?? key) : key;

export const identifierChanges: Change[] = [
  {
    title: 'The loot table of grass paths was renamed',
    at: reference('loot_table'),
    rename: { 'blocks/grass_path': 'blocks/dirt_path' },
  },
  {
    title: 'Recipes with several ingredients were renamed',
    at: reference('recipe'),
    rename: RECIPES,
  },
  {
    title: 'Advancements for recipes were renamed',
    at: reference('advancement'),
    rename: {
      ...Object.fromEntries(recipeAdvancements()),
      'recipes/decorations/honey_block': 'recipes/redstone/honey_block',
      'recipes/decorations/slime_block': 'recipes/redstone/slime_block',
    },
  },
  {
    title: 'The statistic `play_time` replaces `play_one_minute`',
    at: reference('custom_stat'),
    rename: { play_one_minute: 'play_time' },
  },
  {
    title: 'The sound of picking sweet berries was renamed',
    at: reference('sound_event'),
    rename: { 'item.sweet_berries.pick_from_bush': 'block.sweet_berry_bush.pick_berries' },
  },
  {
    title: 'Translations of grass paths and of the time played were renamed',
    at: type('TextObject'),
    values: { translate: { convert: translate } },
    mentions: Object.keys(TRANSLATIONS),
  },
];
