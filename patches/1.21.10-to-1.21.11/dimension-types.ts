import {
  asNumber,
  customOperation,
  type DataObject,
  type Reporter,
  type ResourceFile,
  visitObjects,
  withoutDefaultNamespace,
} from '#patch-api';
import { type Sky, skyAt, UNCHANGED_COLOR } from './fixed-time.ts';

/** The vanilla timelines that apply to the overworld, except for those that follow the sun. */
const FIXED_TIME_TIMELINES = ['minecraft:villager_schedule', 'minecraft:moon'];

/** Dimension types are files or are written directly into dimensions and world presets. */
const REGISTRIES = ['dimension_type', 'dimension', 'worldgen/world_preset'];

export const migrateDimensionTypes = customOperation(
  'Convert dimension types to environment `attributes`, `skybox`, `cardinal_light` and `timelines`',
  (context) => {
    for (const file of REGISTRIES.flatMap((registry) => context.resources(registry))) {
      const json = context.readJson(file.path);
      if (json === undefined) continue;
      const updated = visitObjects(json, (object) => {
        if (!isDimensionType(object)) return;
        const timelineTracks = convertDimensionType(object, file, context.reportAt(file.path));
        if (!timelineTracks) return;
        // Biomes override the colors of a dimension. Only a timeline can modify their colors.
        const timeline = fixedTimeTimeline(file);
        object.timelines = [...FIXED_TIME_TIMELINES, timeline.id];
        context.writeJson(timeline.path, { tracks: timelineTracks });
      });
      context.writeJson(file.path, updated);
    }
  },
);

/** All of these fields were required. */
function isDimensionType(object: DataObject): boolean {
  return 'ultrawarm' in object && 'bed_works' in object && 'infiniburn' in object;
}

function fixedTimeTimeline(file: ResourceFile): { id: string; path: string } {
  return {
    id: `${file.id}_fixed_time`,
    path: file.path
      .replace(`/${file.registry}/`, '/timeline/')
      .replace(/\.json$/, '_fixed_time.json'),
  };
}

const REMOVED_FIELDS = [
  'bed_works',
  'cloud_height',
  'effects',
  'fixed_time',
  'has_raids',
  'natural',
  'piglin_safe',
  'respawn_anchor_works',
  'ultrawarm',
];

/** Returns the tracks of a timeline if the fixed time darkens the colors of biomes. */
function convertDimensionType(
  type: DataObject,
  file: ResourceFile,
  report: Reporter,
): DataObject | undefined {
  const effects = withoutDefaultNamespace(String(type.effects));
  const time = asNumber(type.fixed_time);
  const sky = time === undefined ? undefined : skyAt(time);
  const hasOverworldSky = effects !== 'the_nether' && effects !== 'the_end';

  type.attributes = {
    ...defaultAttributes(file.id === 'minecraft:the_end'),
    ...convertGameplay(type),
    ...convertClouds(type, sky),
    ...(sky ? convertSky(sky, hasOverworldSky) : {}),
    ...EFFECT_ATTRIBUTES[effects],
  };
  if (effects === 'the_nether') {
    type.skybox = 'none';
    type.cardinal_light = 'nether';
  } else if (effects === 'the_end') type.skybox = 'end';

  for (const field of REMOVED_FIELDS) delete type[field];

  if (!sky) {
    type.timelines = '#minecraft:in_overworld';
    if (!hasOverworldSky) {
      report.warning(
        'The fog of this dimension now becomes darker at night, because it uses the effects of another dimension without a fixed time. Set `has_fixed_time` or use your own `timelines` to change this.',
      );
    }
    return undefined;
  }
  type.has_fixed_time = true;
  type.timelines = effects === 'the_end' ? '#minecraft:in_end' : '#minecraft:in_nether';
  if (!hasOverworldSky) return undefined;
  type.timelines = [...FIXED_TIME_TIMELINES];
  if (sky.sky_color === UNCHANGED_COLOR) return undefined;
  return {
    'minecraft:visual/sky_color': constantFactor(sky.sky_color),
    'minecraft:visual/fog_color': constantFactor(sky.fog_color),
  };
}

function constantFactor(value: string): DataObject {
  return { modifier: 'multiply', keyframes: [{ ticks: 0, value }] };
}

/** Attributes that vanilla biomes no longer define because their dimension does. */
function defaultAttributes(isTheEnd: boolean): DataObject {
  const delays = { min_delay: 12000, max_delay: 24000 };
  return {
    'minecraft:audio/ambient_sounds': {
      mood: {
        sound: 'minecraft:ambient.cave',
        tick_delay: 6000,
        block_search_extent: 8,
        offset: 2.0,
      },
    },
    'minecraft:audio/background_music': isTheEnd
      ? {
          default: {
            sound: 'minecraft:music.end',
            min_delay: 6000,
            max_delay: 24000,
            replace_current_music: true,
          },
        }
      : {
          default: { sound: 'minecraft:music.game', ...delays },
          creative: { sound: 'minecraft:music.creative', ...delays },
        },
    'minecraft:visual/fog_color': '#c0d8ff',
    'minecraft:visual/sky_color': '#78a7ff',
  };
}

/** The behavior of the removed effects, taken from the vanilla dimension types. */
const EFFECT_ATTRIBUTES: Record<string, DataObject> = {
  the_nether: {
    'minecraft:gameplay/snow_golem_melts': true,
    'minecraft:visual/fog_start_distance': 10.0,
    'minecraft:visual/fog_end_distance': 96.0,
  },
  the_end: {
    'minecraft:visual/fog_color': '#181318',
    'minecraft:visual/sky_color': '#000000',
    'minecraft:visual/sky_light_color': '#e580ff',
    'minecraft:visual/sky_light_factor': 0.0,
  },
};

function convertGameplay(type: DataObject): DataObject {
  const attributes: DataObject = {};
  if (type.ultrawarm === true) {
    attributes['minecraft:gameplay/water_evaporates'] = true;
    attributes['minecraft:gameplay/fast_lava'] = true;
    attributes['minecraft:visual/default_dripstone_particle'] = {
      type: 'minecraft:dripping_dripstone_lava',
    };
  }
  attributes['minecraft:gameplay/bed_rule'] = convertBedRule(type);
  attributes['minecraft:gameplay/respawn_anchor_works'] = type.respawn_anchor_works === true;
  if (type.piglin_safe === true) attributes['minecraft:gameplay/piglins_zombify'] = false;
  if (type.has_raids === false) attributes['minecraft:gameplay/can_start_raid'] = false;
  if (type.natural === true) attributes['minecraft:gameplay/nether_portal_spawns_piglin'] = true;
  return attributes;
}

function convertBedRule(type: DataObject): DataObject {
  if (type.bed_works !== true)
    return { can_sleep: 'never', can_set_spawn: 'never', explodes: true };
  // Beds only told the player that sleeping is impossible in unnatural dimensions.
  if (type.natural !== true) return { can_sleep: 'never', can_set_spawn: 'never' };
  // It is never dark in dimensions with a fixed time, but sleeping used to be possible.
  if (type.fixed_time !== undefined) return { can_sleep: 'always', can_set_spawn: 'always' };
  return {
    can_sleep: 'when_dark',
    can_set_spawn: 'always',
    error_message: { translate: 'block.minecraft.bed.no_sleep' },
  };
}

function convertClouds(type: DataObject, sky: Sky | undefined): DataObject {
  const height = asNumber(type.cloud_height);
  if (height === undefined) return {};
  return {
    'minecraft:visual/cloud_color': sky?.cloud_color ?? '#ccffffff',
    // The offset used to be part of the game: Mojang converted 192 to 192.33.
    'minecraft:visual/cloud_height': Number((height + 0.33).toFixed(2)),
  };
}

function convertSky(sky: Sky, hasOverworldSky: boolean): DataObject {
  const attributes: DataObject = {
    'minecraft:gameplay/sky_light_level': sky.sky_light_level,
    'minecraft:gameplay/turtle_egg_hatch_chance': sky.turtle_egg_hatch_chance,
    'minecraft:visual/sky_light_color': sky.sky_light_color,
    'minecraft:visual/sky_light_factor': sky.sky_light_factor,
  };
  if (!hasOverworldSky) return attributes;
  attributes['minecraft:visual/sun_angle'] = sky.sun_angle;
  attributes['minecraft:visual/moon_angle'] = sky.moon_angle;
  attributes['minecraft:visual/star_angle'] = sky.star_angle;
  attributes['minecraft:visual/star_brightness'] = sky.star_brightness;
  if (sky.sunrise_sunset_color) {
    attributes['minecraft:visual/sunrise_sunset_color'] = sky.sunrise_sunset_color;
  }
  return attributes;
}
