import {
  type DataObject,
  type Operation,
  reportObjects,
  updateObjects,
  withoutDefaultNamespace,
} from '#patch-api';

const POT_INGREDIENTS = '#minecraft:decorated_pot_ingredients';

/** Recipes that were hardcoded and now state their items, with the values of the vanilla recipes. */
const SPECIAL_RECIPES: Record<string, DataObject> = {
  crafting_decorated_pot: {
    back: POT_INGREDIENTS,
    front: POT_INGREDIENTS,
    left: POT_INGREDIENTS,
    right: POT_INGREDIENTS,
    result: { id: 'minecraft:decorated_pot' },
  },
  crafting_special_bookcloning: {
    source: 'minecraft:written_book',
    material: '#minecraft:book_cloning_target',
    result: { id: 'minecraft:written_book' },
  },
  crafting_special_firework_rocket: {
    shell: 'minecraft:paper',
    fuel: 'minecraft:gunpowder',
    star: 'minecraft:firework_star',
    result: { id: 'minecraft:firework_rocket', count: 3 },
  },
  crafting_special_firework_star: {
    shapes: {
      burst: 'minecraft:feather',
      creeper: '#minecraft:skulls',
      large_ball: 'minecraft:fire_charge',
      star: 'minecraft:gold_nugget',
    },
    trail: 'minecraft:diamond',
    twinkle: 'minecraft:glowstone_dust',
    fuel: 'minecraft:gunpowder',
    dye: '#minecraft:dyes',
    result: { id: 'minecraft:firework_star' },
  },
  crafting_special_firework_star_fade: {
    target: 'minecraft:firework_star',
    dye: '#minecraft:dyes',
    result: { id: 'minecraft:firework_star' },
  },
  crafting_special_mapextending: {
    map: 'minecraft:filled_map',
    material: 'minecraft:paper',
    result: { id: 'minecraft:filled_map' },
  },
  crafting_special_shielddecoration: {
    banner: '#minecraft:banners',
    target: 'minecraft:shield',
    result: { id: 'minecraft:shield' },
  },
};

/** Recipe types that were replaced with general types. */
const REPLACED_RECIPES: Record<string, DataObject> = {
  crafting_special_mapcloning: {
    type: 'minecraft:crafting_transmute',
    category: 'misc',
    group: 'map_cloning',
    input: 'minecraft:filled_map',
    material: 'minecraft:map',
    material_count: { min: 1, max: 8 },
    add_material_count_to_result: true,
    result: { id: 'minecraft:filled_map' },
  },
  crafting_special_tippedarrow: {
    type: 'minecraft:crafting_imbue',
    category: 'misc',
    source: 'minecraft:lingering_potion',
    material: 'minecraft:arrow',
    result: { id: 'minecraft:tipped_arrow', count: 8 },
  },
};

export const migrateRecipes: Operation[] = [
  updateObjects({
    title: 'Add the required items to special recipes, which are no longer hardcoded',
    in: 'recipe',
    update: (recipe) => {
      if (typeof recipe.type !== 'string') return undefined;
      const type = withoutDefaultNamespace(recipe.type);
      const items = SPECIAL_RECIPES[type];
      return items ? { type: `minecraft:${type}`, ...items } : REPLACED_RECIPES[type];
    },
  }),
  reportObjects({
    in: 'recipe',
    where: ({ type }) => isType(type, 'crafting_special_armordye'),
    message:
      'The recipe type `crafting_special_armordye` was removed. Create one recipe of the type `crafting_dye` for each item that can be dyed.',
  }),
  reportObjects({
    in: 'recipe',
    where: ({ type, banner }) =>
      isType(type, 'crafting_special_bannerduplicate') && banner === undefined,
    message:
      'The recipe type `crafting_special_bannerduplicate` now copies a single banner. Create one recipe with the fields `banner` and `result` for each color.',
  }),
];

function isType(type: unknown, expected: string): boolean {
  return typeof type === 'string' && withoutDefaultNamespace(type) === expected;
}

/** Renamed vanilla recipes. The advancements that unlock them are in these categories. */
const RENAMED: Record<string, Record<string, string>> = {
  building_blocks: {
    chiseled_stone_bricks_stone_from_stonecutting: 'chiseled_stone_bricks_from_stone_stonecutting',
    end_stone_brick_slab_from_end_stone_brick_stonecutting:
      'end_stone_brick_slab_from_end_stone_bricks_stonecutting',
    end_stone_brick_stairs_from_end_stone_brick_stonecutting:
      'end_stone_brick_stairs_from_end_stone_bricks_stonecutting',
    mossy_stone_brick_slab_from_mossy_stone_brick_stonecutting:
      'mossy_stone_brick_slab_from_mossy_stone_bricks_stonecutting',
    mossy_stone_brick_stairs_from_mossy_stone_brick_stonecutting:
      'mossy_stone_brick_stairs_from_mossy_stone_bricks_stonecutting',
    prismarine_brick_slab_from_prismarine_stonecutting:
      'prismarine_brick_slab_from_prismarine_bricks_stonecutting',
    prismarine_brick_stairs_from_prismarine_stonecutting:
      'prismarine_brick_stairs_from_prismarine_bricks_stonecutting',
    quartz_slab_from_stonecutting: 'quartz_slab_from_quartz_block_stonecutting',
  },
  decorations: {
    end_stone_brick_wall_from_end_stone_brick_stonecutting:
      'end_stone_brick_wall_from_end_stone_bricks_stonecutting',
    mossy_stone_brick_wall_from_mossy_stone_brick_stonecutting:
      'mossy_stone_brick_wall_from_mossy_stone_bricks_stonecutting',
    stone_brick_walls_from_stone_stonecutting: 'stone_brick_wall_from_stone_stonecutting',
  },
};

export const RENAMED_RECIPES = renamedIds(() => 'minecraft:');
export const RENAMED_RECIPE_ADVANCEMENTS = renamedIds(
  (category) => `minecraft:recipes/${category}/`,
);

function renamedIds(prefix: (category: string) => string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(RENAMED).flatMap(([category, names]) =>
      Object.entries(names).map(([from, to]) => [prefix(category) + from, prefix(category) + to]),
    ),
  );
}
