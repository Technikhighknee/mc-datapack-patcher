import { type Change, isSameId, reference, type, updateObjects } from '#patch-api';

const REMOVED_MUSIC = 'music.overworld.jungle_and_forest';
const MUSIC_BY_BIOME: Record<string, string> = {
  'minecraft:jungle': 'minecraft:music.overworld.jungle',
  'minecraft:sparse_jungle': 'minecraft:music.overworld.sparse_jungle',
  'minecraft:bamboo_jungle': 'minecraft:music.overworld.bamboo_jungle',
  'minecraft:flower_forest': 'minecraft:music.overworld.flower_forest',
};

/** Runs first, because it is known which music these biomes have now. */
export const replaceMusicOfVanillaBiomes = updateObjects({
  title: 'Replace the music of biomes of the game',
  in: 'worldgen/biome',
  update: (object, { file }) => {
    if (!file.id.startsWith('minecraft:') || !isSameId(object.sound, REMOVED_MUSIC)) return;
    object.sound = MUSIC_BY_BIOME[file.id] ?? 'minecraft:music.overworld.forest';
  },
});

export const worldgenChanges: Change[] = [
  {
    title: 'The music `music.overworld.jungle_and_forest` was split into one per biome',
    at: reference('sound_event'),
    rename: { [REMOVED_MUSIC]: 'music.overworld.forest' },
    difference:
      'The sound event `minecraft:music.overworld.jungle_and_forest` was split into one per biome. `minecraft:music.overworld.forest` is used now. Choose another one, such as `minecraft:music.overworld.jungle`, if it fits better.',
  },
  {
    title: 'Rules of structure processors can modify block entities in several ways',
    at: type('ProcessorRule'),
    update: (rule) => {
      if (rule.output_nbt === undefined) return;
      rule.block_entity_modifier = { type: 'minecraft:append_static', data: rule.output_nbt };
      delete rule.output_nbt;
    },
    mentions: ['output_nbt'],
  },
  {
    // Plants were replaced because of their block material, which does not exist anymore.
    title: 'The feature `huge_fungus` lists the blocks that it replaces',
    at: type('HugeFungusConfig'),
    update: (config) => {
      config.replaceable_blocks ??= {
        type: 'minecraft:matching_blocks',
        blocks: [...FUNGUS_REPLACEABLE_BLOCKS],
      };
    },
    mentions: ['huge_fungus'],
  },
];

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
