import {
  asNumber,
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  isTrue,
  type Reporter,
  withoutDefaultNamespace,
} from '#patch-api';
import type { Biome } from './terrain.ts';
import { NETHER_SURFACE, OVERWORLD_SURFACE } from './vanilla-terrain.ts';

/** Where the game has rules for the surface of a biome. */
type Family = 'overworld' | 'nether';

/** Vanilla surface builders with a biome that had the same one and still has the same surface. */
const SIMILAR_BIOMES: Record<string, [Family, string?]> = {
  badlands: ['overworld', 'badlands'],
  basalt_deltas: ['nether', 'basalt_deltas'],
  crimson_forest: ['nether', 'crimson_forest'],
  desert: ['overworld', 'desert'],
  eroded_badlands: ['overworld', 'eroded_badlands'],
  frozen_ocean: ['overworld', 'frozen_ocean'],
  full_sand: ['overworld', 'warm_ocean'],
  giant_tree_taiga: ['overworld', 'old_growth_pine_taiga'],
  grass: ['overworld'],
  gravelly_mountain: ['overworld', 'windswept_gravelly_hills'],
  ice_spikes: ['overworld', 'ice_spikes'],
  mountain: ['overworld', 'windswept_hills'],
  mycelium: ['overworld', 'mushroom_fields'],
  nether: ['nether', 'nether_wastes'],
  ocean_sand: ['overworld', 'lukewarm_ocean'],
  shattered_savanna: ['overworld', 'windswept_savanna'],
  soul_sand_valley: ['nether', 'soul_sand_valley'],
  stone: ['overworld', 'stony_shore'],
  swamp: ['overworld', 'swamp'],
  warped_forest: ['nether', 'warped_forest'],
  wooded_badlands: ['overworld', 'wooded_badlands'],
};
const NETHER_BIOMES = new Set(
  Object.values(SIMILAR_BIOMES).flatMap(([family, biome]) => (family === 'nether' ? [biome] : [])),
);
const END_BIOMES = /^(?:the_end|small_end_islands|end_(?:highlands|midlands|barrens))$/;
const END_STONE: DataObject = { Name: 'minecraft:end_stone' };

/** Bedrock and deepslate mix with the blocks next to them over this height. */
const BEDROCK_HEIGHT = 5;
const DEEPSLATE_START = 0;
const DEEPSLATE_MIXED_UNTIL = 8;

/** Writes the surface builders of all biomes as one rule. */
export function createSurfaceRule(
  settings: DataObject,
  biomes: ReadonlyMap<string, Biome>,
  report: Reporter,
): DataObject {
  const seaLevel = asNumber(settings.sea_level) ?? 0;
  const own: DataObject[] = [];
  const similar = new Map<string, string[]>();
  const inNether: string[] = [];
  let hasOverworld = false;

  for (const [id, { surface }] of biomes) {
    const name = withoutDefaultNamespace(id);
    const builder = typeof surface === 'string' ? withoutDefaultNamespace(surface) : undefined;
    if (surface === undefined && END_BIOMES.test(name)) {
      own.push(whenBiome([id], layers(END_STONE, END_STONE, END_STONE, seaLevel)));
    } else if (surface === undefined) {
      if (name === 'the_void') own.push(whenBiome([id], block(settings.default_block)));
      else if (NETHER_BIOMES.has(name)) inNether.push(id);
      else hasOverworld = true;
    } else if (builder === 'nope') {
      own.push(whenBiome([id], block(settings.default_block)));
    } else if (builder === 'end') {
      own.push(whenBiome([id], layers(END_STONE, END_STONE, END_STONE, seaLevel)));
    } else if (builder !== undefined && SIMILAR_BIOMES[builder]) {
      const [family, biome] = SIMILAR_BIOMES[builder];
      if (biome) similar.set(biome, [...(similar.get(biome) ?? []), id]);
      if (family === 'nether') inNether.push(id);
      else hasOverworld = true;
    } else {
      const rule = convertBuilder(surface, seaLevel, settings, id, report);
      if (rule) own.push(whenBiome([id], rule));
    }
  }

  const surface: DataObject[] = [...own];
  const nether = sequence(NETHER_SURFACE.map((rule) => withBiomes(rule, similar)));
  if (inNether.length > 0) surface.push(hasOverworld ? whenBiome(inNether, nether) : nether);
  if (hasOverworld) surface.push(withBiomes(OVERWORLD_SURFACE, similar));

  const lowest = asNumber(settings.min_surface_level) ?? 0;
  const { minY } = heightsOf(settings);
  const rules = [
    ...bedrock(settings),
    ...(lowest > minY && surface.length > 0 ? [when(above(lowest), sequence(surface))] : surface),
  ];
  if (isTrue(settings.deepslate_enabled)) {
    rules.push(
      when(
        gradient('deepslate', DEEPSLATE_START, DEEPSLATE_MIXED_UNTIL),
        block({ Name: 'minecraft:deepslate', Properties: { axis: 'y' } }),
      ),
    );
  }
  return sequence(rules);
}

/** Converts a surface builder of the datapack. */
function convertBuilder(
  builder: DataValue,
  seaLevel: number,
  settings: DataObject,
  id: string,
  report: Reporter,
): DataObject | undefined {
  const config = isObject(builder) ? builder.config : undefined;
  if (!isObject(builder) || !isObject(config)) {
    report.unsupported(
      `The surface builder of the biome \`${id}\` does not exist, so its surface is unknown. Add a rule for this biome to the \`surface_rule\`.`,
    );
    return undefined;
  }
  if (isSameId(builder.type, 'nope')) return block(settings.default_block);
  if (!isSameId(builder.type, 'default')) {
    report.warning(
      `The biome \`${id}\` used the surface builder \`${builder.type}\` with blocks of its own. It now has these blocks everywhere, without the additional patches of this type. Add a \`noise_threshold\` to the \`surface_rule\` if you need them.`,
    );
  }
  const { top_material, under_material, underwater_material } = config;
  return layers(top_material, under_material, underwater_material, seaLevel);
}

/** The surface builder `default`. Deep water has a ground of a single layer. */
function layers(
  top: DataValue | undefined,
  under: DataValue | undefined,
  underwater: DataValue | undefined,
  seaLevel: number,
): DataObject {
  const isShallow = {
    type: 'minecraft:y_above',
    // The first block of the surface counts as one, and the limit is seven blocks below the sea.
    anchor: { absolute: seaLevel - 6 },
    surface_depth_multiplier: -1,
    add_stone_depth: true,
  };
  const isSand = isObject(under) && isSameId(under.Name, 'sand');
  return sequence([
    when(onFloor({}), [when(above(seaLevel - 1), block(top))]),
    when(isShallow, [
      when(onFloor({ add_surface_depth: true }), block(under)),
      ...(isSand
        ? [
            when(
              onFloor({ add_surface_depth: true, add_surface_secondary_depth: true }),
              block({ Name: 'minecraft:sandstone' }),
            ),
          ]
        : []),
    ]),
    when(onFloor({}), block(underwater)),
  ]);
}

function bedrock(settings: DataObject): DataObject[] {
  const { minY, maxY } = heightsOf(settings);
  const floor = minY + (asNumber(settings.bedrock_floor_position) ?? -BEDROCK_HEIGHT);
  const roof = maxY - (asNumber(settings.bedrock_roof_position) ?? -BEDROCK_HEIGHT);
  const rules: DataObject[] = [];
  const isInside = (y: number) => y >= minY && y <= maxY;
  if (isInside(floor) || isInside(floor + BEDROCK_HEIGHT - 1)) {
    const isBelow = gradient('bedrock_floor', floor, floor + BEDROCK_HEIGHT);
    rules.push(when(isBelow, whenAtLeast(floor, minY, BEDROCK)));
  }
  if (isInside(roof) || isInside(roof - BEDROCK_HEIGHT + 1)) {
    const isAbove = not(gradient('bedrock_roof', roof - BEDROCK_HEIGHT, roof));
    const isTooHigh = not(above(roof + 1));
    rules.push(when(isAbove, roof < maxY ? when(isTooHigh, BEDROCK) : BEDROCK));
  }
  return rules;
}

const BEDROCK = block({ Name: 'minecraft:bedrock' });

function whenAtLeast(y: number, minY: number, rule: DataObject): DataObject {
  return y > minY ? when(above(y), rule) : rule;
}

/** The lowest and the highest block. */
function heightsOf(settings: DataObject): { minY: number; maxY: number } {
  const noise = isObject(settings.noise) ? settings.noise : {};
  const minY = asNumber(noise.min_y) ?? 0;
  return { minY, maxY: minY + (asNumber(noise.height) ?? 256) - 1 };
}

/** Adds biomes to all conditions for a biome with the same surface. */
function withBiomes(rule: DataObject, similar: ReadonlyMap<string, readonly string[]>): DataObject {
  const copy = cloneData(rule) as DataObject;
  const visit = (value: DataValue | undefined): void => {
    if (Array.isArray(value)) value.forEach(visit);
    if (!isObject(value)) return;
    if (Array.isArray(value.biome_is)) {
      value.biome_is = value.biome_is.flatMap((biome) => [
        biome,
        ...(similar.get(withoutDefaultNamespace(String(biome))) ?? []),
      ]);
    }
    Object.values(value).forEach(visit);
  };
  visit(copy);
  return copy;
}

/* --- Parts of rules ------------------------------------------------------------------------ */

function sequence(rules: DataObject[]): DataObject {
  return { type: 'minecraft:sequence', sequence: rules };
}

function block(state: DataValue | undefined): DataObject {
  return { type: 'minecraft:block', result_state: state ?? { Name: 'minecraft:stone' } };
}

function when(condition: DataObject, rule: DataObject | DataObject[]): DataObject {
  const result = Array.isArray(rule) ? sequence(rule) : rule;
  return { type: 'minecraft:condition', if_true: condition, then_run: result };
}

function whenBiome(biomes: string[], rule: DataObject): DataObject {
  return when({ type: 'minecraft:biome', biome_is: biomes }, rule);
}

function not(condition: DataObject): DataObject {
  return { type: 'minecraft:not', invert: condition };
}

function above(y: number): DataObject {
  return {
    type: 'minecraft:y_above',
    anchor: { absolute: y },
    surface_depth_multiplier: 0,
    add_stone_depth: false,
  };
}

function gradient(name: string, from: number, to: number): DataObject {
  return {
    type: 'minecraft:vertical_gradient',
    random_name: `minecraft:${name}`,
    true_at_and_below: { absolute: from },
    false_at_and_above: { absolute: to },
  };
}

function onFloor(depth: DataObject): DataObject {
  return {
    type: 'minecraft:stone_depth',
    offset: 0,
    add_surface_depth: false,
    add_surface_secondary_depth: false,
    surface_type: 'floor',
    ...depth,
  };
}
