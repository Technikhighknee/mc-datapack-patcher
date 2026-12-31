import { type DataObject, type DataValue, isObject, isSameId, type Reporter } from '#patch-api';

const REMOVED_MUSIC = 'minecraft:music.overworld.jungle_and_forest';
const MUSIC_BY_BIOME: Record<string, string> = {
  'minecraft:jungle': 'minecraft:music.overworld.jungle',
  'minecraft:sparse_jungle': 'minecraft:music.overworld.sparse_jungle',
  'minecraft:bamboo_jungle': 'minecraft:music.overworld.bamboo_jungle',
  'minecraft:flower_forest': 'minecraft:music.overworld.flower_forest',
};
const DEFAULT_MUSIC = 'minecraft:music.overworld.forest';

export function replaceRemovedMusic(object: DataObject, biome: string, report: Reporter): void {
  if (!isSameId(object.sound, REMOVED_MUSIC)) return;
  object.sound = MUSIC_BY_BIOME[biome] ?? DEFAULT_MUSIC;
  if (!biome.startsWith('minecraft:')) {
    report.warning(
      `The sound event \`${REMOVED_MUSIC}\` was split into one per biome. This biome now uses \`${DEFAULT_MUSIC}\`. Choose another one, such as \`minecraft:music.overworld.jungle\`, if it fits better.`,
    );
  }
}

/** Rules of structure processors can now modify block entities in several ways. */
export function convertProcessorRule(rule: DataObject): void {
  if (rule.output_nbt === undefined) return;
  rule.block_entity_modifier = { type: 'minecraft:append_static', data: rule.output_nbt };
  delete rule.output_nbt;
}

/** Plants were replaced because of their block material, which does not exist anymore. */
export function addReplaceableBlocks(feature: DataObject): void {
  const config = feature.config;
  if (!isObject(config) || config.replaceable_blocks !== undefined) return;
  config.replaceable_blocks = {
    type: 'minecraft:matching_blocks',
    blocks: [...FUNGUS_REPLACEABLE_BLOCKS],
  };
}

const RENAMED_GAME_EVENTS: Record<string, string> = {
  'minecraft:piston_contract': 'minecraft:block_deactivate',
  'minecraft:piston_extend': 'minecraft:block_activate',
  'minecraft:dispense_fail': 'minecraft:block_activate',
};

/** A tag with an unknown game event would not be loaded at all. */
export function replaceRemovedGameEvents(tag: DataValue): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  const seen = new Set<string>();
  tag.values = tag.values.flatMap((entry) => {
    const id = isObject(entry) ? entry.id : entry;
    if (typeof id !== 'string') return [entry];
    const replacement = Object.entries(RENAMED_GAME_EVENTS).find(([old]) => isSameId(id, old))?.[1];
    if (!replacement) {
      seen.add(id);
      return [entry];
    }
    if (seen.has(replacement)) return [];
    seen.add(replacement);
    return [isObject(entry) ? { ...entry, id: replacement } : replacement];
  });
}

/** The list that Mojang uses for crimson and warped fungi. */
const FUNGUS_REPLACEABLE_BLOCKS = [
  'minecraft:oak_sapling',
  'minecraft:spruce_sapling',
  'minecraft:birch_sapling',
  'minecraft:jungle_sapling',
  'minecraft:acacia_sapling',
  'minecraft:cherry_sapling',
  'minecraft:dark_oak_sapling',
  'minecraft:mangrove_propagule',
  'minecraft:dandelion',
  'minecraft:torchflower',
  'minecraft:poppy',
  'minecraft:blue_orchid',
  'minecraft:allium',
  'minecraft:azure_bluet',
  'minecraft:red_tulip',
  'minecraft:orange_tulip',
  'minecraft:white_tulip',
  'minecraft:pink_tulip',
  'minecraft:oxeye_daisy',
  'minecraft:cornflower',
  'minecraft:wither_rose',
  'minecraft:lily_of_the_valley',
  'minecraft:brown_mushroom',
  'minecraft:red_mushroom',
  'minecraft:wheat',
  'minecraft:sugar_cane',
  'minecraft:attached_pumpkin_stem',
  'minecraft:attached_melon_stem',
  'minecraft:pumpkin_stem',
  'minecraft:melon_stem',
  'minecraft:lily_pad',
  'minecraft:nether_wart',
  'minecraft:cocoa',
  'minecraft:carrots',
  'minecraft:potatoes',
  'minecraft:chorus_plant',
  'minecraft:chorus_flower',
  'minecraft:torchflower_crop',
  'minecraft:pitcher_crop',
  'minecraft:beetroots',
  'minecraft:sweet_berry_bush',
  'minecraft:warped_fungus',
  'minecraft:crimson_fungus',
  'minecraft:weeping_vines',
  'minecraft:weeping_vines_plant',
  'minecraft:twisting_vines',
  'minecraft:twisting_vines_plant',
  'minecraft:cave_vines',
  'minecraft:cave_vines_plant',
  'minecraft:spore_blossom',
  'minecraft:azalea',
  'minecraft:flowering_azalea',
  'minecraft:moss_carpet',
  'minecraft:pink_petals',
  'minecraft:big_dripleaf',
  'minecraft:big_dripleaf_stem',
  'minecraft:small_dripleaf',
];
