import {
  applyChanges,
  asNumber,
  type Change,
  cloneData,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Operation,
  type PatchContext,
  type ResourceFile,
  replaceProperties,
  type,
  updateCommands,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { type Patch, VANILLA_PATCHES } from './vanilla-patches.ts';
import { BAMBOO_VEGETATION, VANILLA_PLACEMENTS } from './vanilla-placements.ts';

const FEATURES = 'worldgen/configured_feature';
const PLACED_FEATURES = 'worldgen/placed_feature';
const BONE_MEAL_TAG =
  'data/minecraft/tags/worldgen/configured_feature/can_spawn_from_bone_meal.json';

const MAX_TRIES = 4096;
/** The largest distance of one modifier `random_offset`. */
const MAX_OFFSET = 16;
/** Two modifiers can express distances up to this one exactly. */
const EXACT_SPREAD = 2 * MAX_OFFSET;

/** Patches by the id of the configured feature that now only places a single plant. */
type SeparatedPatches = Map<string, Patch>;

/**
 * Features no longer repeat themselves. Repetition is part of the placement now.
 *
 * Patches become a selector with one choice, because that choice can have a placement. This keeps
 * their id and meaning. Flowers are separated from their placement instead, because bone meal grows
 * the feature that is in the tag.
 */
export const migrateRandomPatches: Operation[] = [
  customOperation(
    'Replace the features `random_patch`, `flower` and `no_bonemeal_flower` with a placement',
    (context) => {
      keepVanillaPlacements(context);
      const patches = separateOwnPatches(context);
      const ownFeatures = new Set(context.resources(FEATURES).map((file) => file.id));
      for (const [name, patch] of Object.entries(VANILLA_PATCHES)) {
        const id = withNamespace(name);
        if (!ownFeatures.has(id)) patches.set(id, patch);
      }
      applyChanges([moveRepetitionToPlacement(patches), convertRemainingPatches]).apply(context);
      reportPlaceCommands(patches).apply(context);
    },
  ),
];

/**
 * The placed features of the game no longer use the patches of a datapack, or they repeat them
 * with their own numbers. So a datapack with a patch also needs the placed features that used it.
 */
function keepVanillaPlacements(context: PatchContext): void {
  const own = new Set(context.resources(PLACED_FEATURES).map((file) => file.id));
  for (const file of context.resources(FEATURES)) {
    const users = Object.entries(VANILLA_PLACEMENTS).filter(
      ([name, { feature }]) => feature === file.id && !own.has(withNamespace(name)),
    );
    if (users.length === 0) continue;
    const overlay = file.path.slice(0, file.path.indexOf('data/'));
    for (const [name, placed] of users) {
      context.writeJson(
        `${overlay}data/minecraft/${PLACED_FEATURES}/${name}.json`,
        cloneData(placed),
      );
    }
    const bamboo = `data/minecraft/${FEATURES}/bamboo_vegetation.json`;
    if (file.id === 'minecraft:patch_grass_jungle' && !context.exists(overlay + bamboo)) {
      context.writeJson(overlay + bamboo, cloneData(BAMBOO_VEGETATION));
    }
    context
      .reportAt(file.path)
      .info(
        `The game no longer repeats the plants of \`${file.id}\` like this datapack. The datapack now also contains the placed features that used it, so that they still do: ${users.map(([name]) => `\`${name}\``).join(', ')}.`,
      );
  }
}

/** Separates patches that the game, or bone meal, expects to place a single plant. */
function separateOwnPatches(context: PatchContext): SeparatedPatches {
  const patches: SeparatedPatches = new Map();
  for (const file of context.resources(FEATURES)) {
    const feature = context.readJson(file.path);
    if (!isObject(feature)) continue;
    const report = context.reportAt(file.path);
    const replacement = VANILLA_PATCHES[withoutDefaultNamespace(file.id)]?.feature;
    const isFlower = isSameId(feature.type, 'flower');
    const isPatch = isFlower || isSameId(feature.type, 'random_patch');
    if (!isPatch || (!isFlower && replacement !== file.id)) continue;
    const { config } = feature;
    const placed = isObject(config) ? config.feature : undefined;
    const patch = isObject(config) ? readPatch(config) : undefined;
    if (!patch || !isObject(placed) || !isObject(placed.feature)) {
      report.unsupported(
        'The feature types `flower` and `random_patch` were removed. Make this configured feature place a single plant, and add the modifiers `count` and `random_offset` to the placed features that use it.',
      );
      continue;
    }
    patches.set(file.id, patch);
    context.writeJson(file.path, placed.feature);
    if (isFlower && replacement !== file.id) allowBoneMeal(context, file);
  }
  return patches;
}

function readPatch(config: DataObject): Patch | undefined {
  const { feature } = config;
  const tries = asNumber(config.tries) ?? 128;
  const xzSpread = asNumber(config.xz_spread) ?? 7;
  const ySpread = asNumber(config.y_spread) ?? 3;
  const placement = isObject(feature) && Array.isArray(feature.placement) ? feature.placement : [];
  return { tries, xzSpread, ySpread, placement: placement as DataObject[] };
}

function repetition({ tries, xzSpread, ySpread }: Patch): DataObject[] {
  const horizontal = offsets(xzSpread);
  const vertical = offsets(ySpread);
  const length = Math.max(horizontal.length, vertical.length);
  return [
    ...counts(tries),
    ...Array.from({ length }, (_, index) => ({
      type: 'minecraft:random_offset',
      xz_spread: horizontal[index] ?? 0,
      y_spread: vertical[index] ?? 0,
    })),
  ];
}

/** Two modifiers multiply their numbers if one does not allow that many. */
function counts(tries: number): DataObject[] {
  const count = (number: number) => ({ type: 'minecraft:count', count: number });
  if (tries <= MAX_TRIES) return [count(tries)];
  const smallest = Math.ceil(tries / MAX_TRIES);
  const factors = Array.from({ length: smallest }, (_, index) => smallest + index);
  const factor = factors.find((candidate) => tries % candidate === 0) ?? smallest;
  return [count(factor), count(Math.round(tries / factor))];
}

/**
 * The distance was the difference of two random numbers from 0 to `spread`. Two modifiers with one
 * of these numbers each have the same result, if one modifier does not allow the distance.
 */
function offsets(spread: number): DataObject[] {
  if (spread <= MAX_OFFSET) {
    return [{ type: 'minecraft:trapezoid', min: -spread, max: spread, plateau: 0 }];
  }
  if (spread > EXACT_SPREAD) {
    return [...offsets(EXACT_SPREAD), ...offsets(spread - EXACT_SPREAD)];
  }
  const [less, more] = [Math.floor(spread / 2), Math.ceil(spread / 2)];
  return [uniform(-less, more), uniform(-more, less)];
}

function uniform(min: number, max: number): DataObject {
  return { type: 'minecraft:uniform', min_inclusive: min, max_inclusive: max };
}

function allowBoneMeal(context: PatchContext, file: ResourceFile): void {
  const overlay = file.path.slice(0, file.path.indexOf('data/'));
  const path = overlay + BONE_MEAL_TAG;
  const tag = context.exists(path) ? context.readJson(path) : { values: [] };
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  context.writeJson(path, { ...tag, values: [...tag.values, file.id] });
}

function moveRepetitionToPlacement(patches: SeparatedPatches): Change {
  return {
    title: 'Placed features repeat flowers and plants, which are separate features now',
    at: type('PlacedFeature'),
    update: (placed) => {
      const { feature, placement } = placed;
      if (typeof feature !== 'string' || !Array.isArray(placement)) return;
      const id = withNamespace(feature);
      if (id === 'minecraft:single_piece_of_grass') placed.feature = 'minecraft:grass';
      const patch = patches.get(id);
      if (!patch) return;
      placed.feature = VANILLA_PATCHES[withoutDefaultNamespace(id)]?.feature ?? id;
      placed.placement = [...placement, ...repetition(patch), ...patch.placement];
    },
  };
}

const convertRemainingPatches: Change = {
  title: 'The other patches are a selector with one choice, which has a placement',
  at: type('ConfiguredFeature'),
  update: (feature, { report }) => {
    const isFlower = isSameId(feature.type, 'flower');
    const isPatch =
      isFlower ||
      isSameId(feature.type, 'random_patch') ||
      isSameId(feature.type, 'no_bonemeal_flower');
    if (!isPatch || !isObject(feature.config)) return;
    const patch = readPatch(feature.config);
    const placed = feature.config.feature;
    if (!patch || placed === undefined) {
      report.unsupported(
        `The feature type \`random_patch\` was removed. The placement modifier \`count\` replaces it, but it only allows ${MAX_TRIES} tries. Use two of them, whose numbers are multiplied.`,
      );
      return;
    }
    if (isFlower) {
      report.warning(
        'Bone meal no longer grows flowers of features that are written directly into other files. Create a configured feature for this flower and add it to the tag `can_spawn_from_bone_meal`.',
      );
    }
    if (Math.max(patch.xzSpread, patch.ySpread) > EXACT_SPREAD) {
      report.warning(
        `This patch reaches as far as before, but plants are more often close to its center, because several modifiers \`random_offset\` replace a distance above ${EXACT_SPREAD} blocks.`,
      );
    }
    const inner = isObject(placed) ? placed.feature! : select(placed);
    const choice = { feature: inner, placement: [...repetition(patch), ...patch.placement] };
    replaceProperties(feature, Object.entries(select(choice)));
  },
};

function select(choice: DataValue): DataObject {
  return { type: 'minecraft:simple_random_selector', config: { features: [choice] } };
}

function reportPlaceCommands(patches: SeparatedPatches): Operation {
  return updateCommands({
    title: 'Report `/place feature` with features that place a single plant now',
    commands: 'place',
    update: ({ args }, { report }) => {
      const [type, feature] = args;
      if (type !== 'feature' || feature === undefined) return;
      const id = withNamespace(feature);
      if (id === 'minecraft:single_piece_of_grass') args[1] = 'minecraft:grass';
      if (!patches.has(id)) return;
      const replacement = VANILLA_PATCHES[withoutDefaultNamespace(id)]?.feature ?? id;
      args[1] = replacement;
      report.warning(
        `The configured feature \`${replacement}\` only places a single plant now. Create a feature of the type \`simple_random_selector\` with a \`count\` in its placement if you need a patch.`,
      );
    },
  });
}
