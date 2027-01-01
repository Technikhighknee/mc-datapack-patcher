import { type Change, customOperation, isObject, isSameId, reference } from '#patch-api';

const DYES: Record<string, string> = {
  rose_red: 'red_dye',
  cactus_green: 'green_dye',
  dandelion_yellow: 'yellow_dye',
};

const DYE_RECIPES: Record<string, string> = {
  cactus_green: 'green_dye',
  light_blue_dye_from_lapis_bonemeal: 'light_blue_dye_from_blue_white_dye',
  light_gray_dye_from_gray_bonemeal: 'light_gray_dye_from_gray_white_dye',
  light_gray_dye_from_ink_bonemeal: 'light_gray_dye_from_black_white_dye',
  magenta_dye_from_lapis_ink_bonemeal: 'magenta_dye_from_blue_red_white_dye',
  magenta_dye_from_lapis_red_pink: 'magenta_dye_from_blue_red_pink',
  pink_dye_from_red_bonemeal: 'pink_dye_from_red_white_dye',
};

export const identifierChanges: Change[] = [
  {
    title: 'Signs have a kind of wood, and three dyes and the smooth stone slab were renamed',
    at: reference('item'),
    rename: { sign: 'oak_sign', stone_slab: 'smooth_stone_slab', ...DYES },
  },
  {
    title: 'The blocks of signs and the smooth stone slab were renamed',
    at: reference('block'),
    rename: {
      sign: 'oak_sign',
      wall_sign: 'oak_wall_sign',
      stone_slab: 'smooth_stone_slab',
    },
  },
  {
    title: 'The recipes of signs and dyes were renamed',
    at: reference('recipe'),
    rename: { sign: 'oak_sign', ...DYE_RECIPES },
  },
  {
    title: 'The advancements for recipes of signs and dyes were renamed',
    at: reference('advancement'),
    rename: {
      'recipes/decorations/sign': 'recipes/decorations/oak_sign',
      ...Object.fromEntries(
        Object.entries(DYE_RECIPES).map(([from, to]) => [
          `recipes/misc/${from}`,
          `recipes/misc/${to}`,
        ]),
      ),
    },
  },
  {
    title: 'Two loot tables were renamed',
    at: reference('loot_table'),
    rename: {
      'chests/village_blacksmith': 'chests/village/village_weaponsmith',
      'entities/mushroom_cow': 'entities/mooshroom',
    },
  },
];

/** Banners get their patterns in a loom. The game reports the recipe as an error. */
export const removeBannerRecipes = customOperation(
  'Remove recipes of the type `crafting_special_banneraddpattern`',
  (context) => {
    for (const file of context.resources('recipes')) {
      const recipe = file.path.endsWith('.json') ? context.readJson(file.path) : undefined;
      if (!isObject(recipe)) continue;
      const report = context.reportAt(file.path);
      if (isSameId(recipe.type, 'crafting_special_banneraddpattern')) {
        context.delete(file.path);
        report.warning(
          'This special recipe type was removed, because players add patterns to banners with a loom now. The recipe was deleted.',
        );
      } else if (isSameId(recipe.type, 'crafting_special_repairitem')) {
        report.unsupported(
          'Minecraft 1.14 to 1.14.2 do not have this special recipe type. Players repair items with a grindstone there. The recipe works again since 1.14.3.',
        );
      }
    }
  },
);
