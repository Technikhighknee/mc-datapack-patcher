import type { DataObject, DataValue } from '#patch-api';

/** The flags that selected parts of the terrain generation before they became data-driven. */
export interface NoiseFlags {
  hasAquifers: boolean;
  hasOreVeins: boolean;
  hasNoiseCaves: boolean;
  hasNoodleCaves: boolean;
  isLargeBiomes: boolean;
  isEnd: boolean;
  /** The directory of density functions that replace the vanilla ones, e.g. `example:hills`. */
  ownFunctions?: string | undefined;
}

type Density = string | number | DataObject;

/** Builds the noise router that the game used for these flags, taken from the vanilla noise settings. */
export function createNoiseRouter(flags: NoiseFlags): DataObject {
  const directory = flags.isLargeBiomes ? 'overworld_large_biomes' : 'overworld';
  const shape = flags.ownFunctions ?? `minecraft:${directory}`;
  const suffix = flags.isLargeBiomes ? '_large' : '';
  const aquifer = (density: Density) => (flags.hasAquifers ? density : 0);
  const vein = (density: Density) => (flags.hasOreVeins ? density : 0);
  const climate = (density: Density) => (flags.isEnd ? 0 : density);
  return {
    barrier: aquifer(noise('aquifer_barrier', 1, 0.5)),
    fluid_level_floodedness: aquifer(noise('aquifer_fluid_level_floodedness', 1, 0.67)),
    fluid_level_spread: aquifer(noise('aquifer_fluid_level_spread', 1, 0.7142857142857143)),
    lava: aquifer(noise('aquifer_lava', 1, 1)),
    temperature: climate(shiftedNoise(`temperature${suffix}`)),
    vegetation: climate(shiftedNoise(`vegetation${suffix}`)),
    continents: climate(`minecraft:${directory}/continents`),
    erosion: climate(`minecraft:${directory}/erosion`),
    depth: climate(`${shape}/depth`),
    ridges: climate('minecraft:overworld/ridges'),
    initial_density_without_jaggedness: flags.isEnd
      ? wrap('cache_2d', { type: 'minecraft:end_islands' })
      : initialDensity(shape),
    final_density: finalDensity(flags, shape),
    vein_toggle: vein(veinNoise('ore_veininess', 1.5)),
    vein_ridged: vein(
      combine(
        'add',
        -0.07999999821186066,
        combine(
          'max',
          wrap('abs', veinNoise('ore_vein_a', 4)),
          wrap('abs', veinNoise('ore_vein_b', 4)),
        ),
      ),
    ),
    vein_gap: vein(noise('ore_gap', 1, 1)),
  };
}

function initialDensity(shape: string): DataObject {
  const factor = wrap('cache_2d', `${shape}/factor`);
  return combine('mul', 4, wrap('quarter_negative', combine('mul', `${shape}/depth`, factor)));
}

function finalDensity(flags: NoiseFlags, shape: string): DataObject {
  const slopedCheese = `${flags.isEnd ? 'minecraft:end' : shape}/sloped_cheese`;
  const terrain = flags.hasNoiseCaves ? withCaves(slopedCheese) : slopedCheese;
  const density = wrap(
    'squeeze',
    combine('mul', 0.64, wrap('interpolated', wrap('blend_density', wrap('slide', terrain)))),
  );
  return flags.hasNoodleCaves
    ? combine('min', density, 'minecraft:overworld/caves/noodle')
    : density;
}

function withCaves(slopedCheese: string): DataObject {
  const entrances = 'minecraft:overworld/caves/entrances';
  const pillars = 'minecraft:overworld/caves/pillars';
  const caveLayer = combine('mul', 4, wrap('square', noise('cave_layer', 1, 8)));
  const cheese = combine(
    'add',
    clamp(combine('add', 0.27, noise('cave_cheese', 1, 0.6666666666666666)), -1, 1),
    clamp(combine('add', 1.5, combine('mul', -0.64, slopedCheese)), 0, 0.5),
  );
  const spaghetti = combine(
    'add',
    'minecraft:overworld/caves/spaghetti_2d',
    'minecraft:overworld/caves/spaghetti_roughness_function',
  );
  const caves = combine(
    'min',
    combine('min', combine('add', caveLayer, cheese), entrances),
    spaghetti,
  );
  return rangeChoice(slopedCheese, -1000000, 1.5625, {
    inside: combine('min', slopedCheese, combine('mul', 5, entrances)),
    outside: combine(
      'max',
      caves,
      rangeChoice(pillars, -1000000, 0.03, { inside: -1000000, outside: pillars }),
    ),
  });
}

function veinNoise(name: string, scale: number): DataObject {
  return wrap(
    'interpolated',
    rangeChoice('minecraft:y', -60, 51, { inside: noise(name, scale, scale), outside: 0 }),
  );
}

function noise(name: string, xzScale: number, yScale: number): DataObject {
  return {
    type: 'minecraft:noise',
    noise: `minecraft:${name}`,
    xz_scale: xzScale,
    y_scale: yScale,
  };
}

function shiftedNoise(name: string): DataObject {
  return {
    type: 'minecraft:shifted_noise',
    noise: `minecraft:${name}`,
    xz_scale: 0.25,
    y_scale: 0,
    shift_x: 'minecraft:shift_x',
    shift_y: 0,
    shift_z: 'minecraft:shift_z',
  };
}

export function wrap(type: string, argument: DataValue): DataObject {
  return { type: `minecraft:${type}`, argument };
}

export function combine(type: string, argument1: DataValue, argument2: DataValue): DataObject {
  return { type: `minecraft:${type}`, argument1, argument2 };
}

function clamp(input: DataValue, min: number, max: number): DataObject {
  return { type: 'minecraft:clamp', input, min, max };
}

function rangeChoice(
  input: DataValue,
  from: number,
  to: number,
  { inside, outside }: { inside: DataValue; outside: DataValue },
): DataObject {
  return {
    type: 'minecraft:range_choice',
    input,
    min_inclusive: from,
    max_exclusive: to,
    when_in_range: inside,
    when_out_of_range: outside,
  };
}
