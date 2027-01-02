import { withNamespace, withoutDefaultNamespace } from '#patch-api';

/** Vanilla items that were renamed. */
export const RENAMED_ITEMS = { scute: 'turtle_scute' };

/** Vanilla item tags that were renamed. */
export const RENAMED_ITEM_TAGS = {
  axolotl_tempt_items: 'axolotl_food',
  // `tools` was the only content of `breaks_decorated_pots`, which now lists the same items.
  tools: 'breaks_decorated_pots',
};

/** Adds the implicit namespace. A macro placeholder may already contain one. */
export function fullId(id: string): string {
  return id.includes('$(') ? id : withNamespace(id);
}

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

/** Enchantments whose highest level is 1. */
const SINGLE_LEVEL = new Set([
  'aqua_affinity',
  'binding_curse',
  'channeling',
  'flame',
  'infinity',
  'mending',
  'multishot',
  'silk_touch',
  'vanishing_curse',
]);

export const hasSingleLevel = (id: string): boolean =>
  SINGLE_LEVEL.has(withoutDefaultNamespace(id));

/** The paths to the level of each enchantment in `levels`. */
export const pathsToLevels = (component: string): string[] =>
  [...ENCHANTMENTS].map((name) => `"minecraft:${component}".levels."minecraft:${name}"`);

/** Identifiers with macro placeholders are only known when the function runs. */
export function isKnownEnchantment(id: string): boolean {
  return id.includes('$(') || ENCHANTMENTS.has(withoutDefaultNamespace(id));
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
