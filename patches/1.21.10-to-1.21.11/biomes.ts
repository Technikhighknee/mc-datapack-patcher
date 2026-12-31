import {
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type PatchContext,
  visitObjects,
  withNamespace,
} from '#patch-api';
import { biomesInTag, REMOVED_TAGS, reportUnreachableBiomes } from './biome-tags.ts';
import { darken, toHexColor } from './colors.ts';

/** The dimension effects `minecraft:the_end` rendered the fog color of biomes this much darker. */
const END_FOG_BRIGHTNESS = 0.15;

export const migrateBiomes = customOperation(
  'Move biome `effects` and the replaced biome tags to environment `attributes`',
  (context) => {
    const endBiomes = findEndBiomes(context);
    const tags = new Map(REMOVED_TAGS.map((tag) => [tag, biomesInTag(context, tag)]));
    for (const file of context.resources('worldgen/biome')) {
      const biome = context.readJson(file.path);
      if (!isObject(biome) || !isObject(biome.effects)) continue;
      const report = context.reportAt(file.path);
      const attributes = {
        ...convertEffects(biome.effects, { isInEnd: endBiomes.has(file.id) }),
        ...attributesOfTags(biome.effects, (tag) => tags.get(tag)!.has(file.id)),
        ...(isObject(biome.attributes) ? biome.attributes : {}),
      };
      for (const effect of MOVED_EFFECTS) delete biome.effects[effect];
      if (hasSeveralTracks(biome.effects.music)) {
        report.unsupported(
          'A biome can only have one music track per situation now. Combine the tracks in one sound event of your resource pack and set it as `minecraft:audio/background_music` in `attributes`.',
        );
      } else delete biome.effects.music;
      biome.attributes = attributes;
      context.writeJson(file.path, biome);
    }
    reportUnreachableBiomes(context);
  },
);

const MOVED_EFFECTS = [
  'fog_color',
  'water_fog_color',
  'sky_color',
  'particle',
  'ambient_sound',
  'mood_sound',
  'additions_sound',
  'music_volume',
];

function convertEffects(effects: DataObject, { isInEnd }: { isInEnd: boolean }): DataObject {
  const attributes: DataObject = {};
  const { fog_color, water_fog_color, sky_color, particle, music, music_volume } = effects;
  if (fog_color !== undefined) {
    const fog = isInEnd ? darken(fog_color, END_FOG_BRIGHTNESS) : fog_color;
    attributes['minecraft:visual/fog_color'] = toHexColor(fog);
  }
  if (water_fog_color !== undefined) {
    attributes['minecraft:visual/water_fog_color'] = toHexColor(water_fog_color);
  }
  if (sky_color !== undefined) attributes['minecraft:visual/sky_color'] = toHexColor(sky_color);
  if (isObject(particle) && particle.options !== undefined) {
    attributes['minecraft:visual/ambient_particles'] = [
      { particle: particle.options, probability: particle.probability },
    ];
  }
  // Dimensions now provide cave sounds. An empty value keeps biomes without them silent.
  attributes['minecraft:audio/ambient_sounds'] = convertAmbientSounds(effects);
  if (Array.isArray(music) && !hasSeveralTracks(music)) {
    attributes['minecraft:audio/background_music'] = convertMusic(music[0]);
  }
  if (music_volume !== undefined && music_volume !== 1) {
    attributes['minecraft:audio/music_volume'] = music_volume;
  }
  return attributes;
}

function convertAmbientSounds(effects: DataObject): DataObject {
  const sounds: DataObject = {};
  if (effects.ambient_sound !== undefined) sounds.loop = effects.ambient_sound;
  if (effects.mood_sound !== undefined) sounds.mood = effects.mood_sound;
  if (effects.additions_sound !== undefined) sounds.additions = effects.additions_sound;
  return sounds;
}

function hasSeveralTracks(music: DataValue | undefined): boolean {
  return Array.isArray(music) && music.length > 1;
}

function convertMusic(entry: DataValue | undefined): DataObject {
  if (!isObject(entry) || !isObject(entry.data)) return {};
  const track = { ...entry.data };
  if (track.replace_current_music === false) delete track.replace_current_music;
  return { default: track };
}

const VANILLA_MUSIC = { min_delay: 12000, max_delay: 24000 };

/** The values that Mojang gave to the biomes in these tags. */
function attributesOfTags(effects: DataObject, isIn: (tag: string) => boolean): DataObject {
  const attributes: DataObject = {};
  if (isIn('has_closer_water_fog')) {
    attributes['minecraft:visual/water_fog_end_distance'] = {
      modifier: 'multiply',
      argument: 0.85,
    };
  }
  if (isIn('increased_fire_burnout')) {
    attributes['minecraft:gameplay/increased_fire_burnout'] = true;
  }
  if (isIn('snow_golem_melts')) attributes['minecraft:gameplay/snow_golem_melts'] = true;
  if (isIn('without_patrol_spawns')) {
    attributes['minecraft:gameplay/can_pillager_patrol_spawn'] = false;
  }
  // The music of the biome had priority over the underwater music.
  if (isIn('plays_underwater_music') && effects.music === undefined) {
    attributes['minecraft:audio/background_music'] = {
      default: { ...VANILLA_MUSIC, sound: 'minecraft:music.game' },
      creative: { ...VANILLA_MUSIC, sound: 'minecraft:music.creative' },
      underwater: { ...VANILLA_MUSIC, sound: 'minecraft:music.under_water' },
    };
  }
  return attributes;
}

/** Biomes that generate in the End or in dimensions of the datapack with the effects of the End. */
function findEndBiomes(context: PatchContext): Set<string> {
  const biomes = biomesInTag(context, 'is_end');
  const endTypes = new Set(['minecraft:the_end']);
  for (const file of context.resources('dimension_type')) {
    const type = context.readJson(file.path);
    if (!isObject(type)) continue;
    if (isSameId(type.effects, 'the_end')) endTypes.add(file.id);
    else endTypes.delete(file.id);
  }
  for (const file of context.resources('dimension')) {
    const dimension = context.readJson(file.path);
    if (!isObject(dimension)) continue;
    const { type, generator } = dimension;
    const isEnd = isObject(type)
      ? isSameId(type.effects, 'the_end')
      : typeof type === 'string' && endTypes.has(withNamespace(type));
    if (!isEnd || generator === undefined) continue;
    visitObjects(generator, ({ biome }) => {
      if (typeof biome === 'string') biomes.add(withNamespace(biome));
    });
  }
  return biomes;
}
