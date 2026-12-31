import { createIdMapper, withNamespace, withoutDefaultNamespace } from '#patch-api';

const renameItem = createIdMapper({ scute: 'turtle_scute' });
/** Vanilla item tags that were renamed. */
export const RENAMED_ITEM_TAGS = {
  axolotl_tempt_items: 'axolotl_food',
  // `tools` was the only content of `breaks_decorated_pots`, which now lists the same items.
  tools: 'breaks_decorated_pots',
};
const renameItemTag = createIdMapper(RENAMED_ITEM_TAGS);
const renameEnchantment = createIdMapper({ sweeping: 'sweeping_edge' });
const renameAttribute = createIdMapper({ 'horse.jump_strength': 'generic.jump_strength' });

/** Adds the implicit namespace. A macro placeholder may already contain one. */
export function fullId(id: string): string {
  return id.includes('$(') ? id : withNamespace(id);
}

/** Accepts an item, or a tag with a leading `#`. */
export function currentItemId(id: string): string {
  return id.startsWith('#') ? `#${currentItemTag(id.slice(1))}` : (renameItem(id) ?? id);
}

export const currentItemTag = (id: string): string => renameItemTag(id) ?? id;
export const currentEnchantmentId = (id: string): string => renameEnchantment(id) ?? id;
export const currentAttributeId = (id: string): string => renameAttribute(id) ?? id;

/** The enchantment registry of 1.20.4 after renaming. Unknown enchantments are now errors. */
const ENCHANTMENTS = new Set(
  (
    'aqua_affinity bane_of_arthropods binding_curse blast_protection channeling depth_strider ' +
    'efficiency feather_falling fire_aspect fire_protection flame fortune frost_walker impaling ' +
    'infinity knockback looting loyalty luck_of_the_sea lure mending multishot piercing power ' +
    'projectile_protection protection punch quick_charge respiration riptide sharpness silk_touch ' +
    'smite soul_speed sweeping_edge swift_sneak thorns unbreaking vanishing_curse'
  ).split(' '),
);

/** Identifiers with macro placeholders are only known when the function runs. */
export function isKnownEnchantment(id: string): boolean {
  return id.includes('$(') || ENCHANTMENTS.has(withoutDefaultNamespace(id));
}

const BLOCK_ENTITIES: Record<string, string> = {
  bee_nest: 'beehive',
  beehive: 'beehive',
  chain_command_block: 'command_block',
  command_block: 'command_block',
  repeating_command_block: 'command_block',
  shield: 'banner',
  soul_campfire: 'campfire',
  spawner: 'mob_spawner',
  suspicious_gravel: 'brushable_block',
  suspicious_sand: 'brushable_block',
};
const NAMESAKE_BLOCK_ENTITIES = new Set(
  (
    'barrel beacon bell blast_furnace brewing_stand calibrated_sculk_sensor campfire chest ' +
    'chiseled_bookshelf comparator conduit crafter daylight_detector decorated_pot dispenser ' +
    'dropper enchanting_table ender_chest furnace hopper jigsaw jukebox lectern sculk_catalyst ' +
    'sculk_sensor sculk_shrieker smoker structure_block trapped_chest trial_spawner'
  ).split(' '),
);
const BLOCK_ENTITY_SUFFIXES: [RegExp, string][] = [
  [/_hanging_sign$/, 'hanging_sign'],
  [/_sign$/, 'sign'],
  [/_banner$/, 'banner'],
  [/_bed$/, 'bed'],
  [/(?:^|_)shulker_box$/, 'shulker_box'],
  [/_(?:head|skull)$/, 'skull'],
];

/** The block entity that an item places. Block entity data must now name it. */
export function blockEntityOf(item: string): string | undefined {
  if (NAMESAKE_BLOCK_ENTITIES.has(item)) return withNamespace(item);
  const id =
    BLOCK_ENTITIES[item] ?? BLOCK_ENTITY_SUFFIXES.find(([suffix]) => suffix.test(item))?.[1];
  return id && withNamespace(id);
}

const NAMESAKE_ENTITIES = new Set(
  (
    'armor_stand chest_minecart command_block_minecart furnace_minecart glow_item_frame ' +
    'hopper_minecart item_frame minecart painting tnt_minecart'
  ).split(' '),
);

/** The entity that an item spawns. Entity data must now name it. */
export function entityOf(item: string): string | undefined {
  if (item.endsWith('_spawn_egg')) return withNamespace(item.slice(0, -'_spawn_egg'.length));
  if (NAMESAKE_ENTITIES.has(item)) return withNamespace(item);
  if (/_chest_(?:boat|raft)$/.test(item)) return 'minecraft:chest_boat';
  return /_(?:boat|raft)$/.test(item) ? 'minecraft:boat' : undefined;
}

/** Dye colors by their former numeric identifier. */
export const DYE_COLORS = [
  'white',
  'orange',
  'magenta',
  'light_blue',
  'yellow',
  'lime',
  'pink',
  'gray',
  'light_gray',
  'cyan',
  'purple',
  'blue',
  'brown',
  'green',
  'red',
  'black',
];

/** Attribute operations by their former numeric identifier. */
export const ATTRIBUTE_OPERATIONS = ['add_value', 'add_multiplied_base', 'add_multiplied_total'];

/** Firework shapes by their former numeric identifier. */
export const FIREWORK_SHAPES = ['small_ball', 'large_ball', 'star', 'creeper', 'burst'];

/** Map decorations by their former numeric identifier. */
export const MAP_DECORATIONS = [
  'player',
  'frame',
  'red_marker',
  'blue_marker',
  'target_x',
  'target_point',
  'player_off_map',
  'player_off_limits',
  'mansion',
  'monument',
  ...DYE_COLORS.map((color) => `banner_${color}`),
  'red_x',
  'village_desert',
  'village_plains',
  'village_savanna',
  'village_snowy',
  'village_taiga',
  'jungle_temple',
  'swamp_hut',
];

/** Banner patterns by their former short code. */
export const BANNER_PATTERNS: Record<string, string> = {
  b: 'minecraft:base',
  bl: 'minecraft:square_bottom_left',
  br: 'minecraft:square_bottom_right',
  tl: 'minecraft:square_top_left',
  tr: 'minecraft:square_top_right',
  bs: 'minecraft:stripe_bottom',
  ts: 'minecraft:stripe_top',
  ls: 'minecraft:stripe_left',
  rs: 'minecraft:stripe_right',
  cs: 'minecraft:stripe_center',
  ms: 'minecraft:stripe_middle',
  drs: 'minecraft:stripe_downright',
  dls: 'minecraft:stripe_downleft',
  ss: 'minecraft:small_stripes',
  cr: 'minecraft:cross',
  sc: 'minecraft:straight_cross',
  bt: 'minecraft:triangle_bottom',
  tt: 'minecraft:triangle_top',
  bts: 'minecraft:triangles_bottom',
  tts: 'minecraft:triangles_top',
  ld: 'minecraft:diagonal_left',
  rd: 'minecraft:diagonal_up_right',
  lud: 'minecraft:diagonal_up_left',
  rud: 'minecraft:diagonal_right',
  mc: 'minecraft:circle',
  mr: 'minecraft:rhombus',
  vh: 'minecraft:half_vertical',
  hh: 'minecraft:half_horizontal',
  vhr: 'minecraft:half_vertical_right',
  hhb: 'minecraft:half_horizontal_bottom',
  bo: 'minecraft:border',
  cbo: 'minecraft:curly_border',
  gra: 'minecraft:gradient',
  gru: 'minecraft:gradient_up',
  bri: 'minecraft:bricks',
  glb: 'minecraft:globe',
  cre: 'minecraft:creeper',
  sku: 'minecraft:skull',
  flo: 'minecraft:flower',
  moj: 'minecraft:mojang',
  pig: 'minecraft:piglin',
};
