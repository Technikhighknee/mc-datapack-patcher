import {
  type Change,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type PatchContext,
  type Reporter,
  replaceProperties,
  type,
  visitObjects,
  withNamespace,
} from '#patch-api';
import { combineRanges, mapIntProvider, rangeOfIntProvider } from './int-providers.ts';

const MAX_CUBOID_SIZE = 16;

/** Features may be placed in the chunk that is generated and in its neighbors. */
const ALLOWED_DOMAIN: Domain = { min: -16, max: 31 };

/** Horizontal positions relative to the corner of a chunk. */
interface Domain {
  min: number;
  max: number;
}

/** In the order in which the game looked for them. */
const ANCHORS = ['absolute', 'above_bottom', 'below_top', 'relative_to_sea_level'];

export const placementChanges: Change[] = [
  {
    title: 'Heights only contain a single property',
    at: type('VerticalAnchor'),
    update: (height) => {
      const used = ANCHORS.find((anchor) => height[anchor] !== undefined);
      if (used) replaceProperties(height, [[used, height[used]]]);
    },
  },
  {
    title: 'The size of `cuboid` placements includes the last block',
    at: type('CuboidModifier'),
    update: (cuboid, { report }) => {
      for (const size of ['xz_size', 'y_size']) increaseSize(cuboid, size, report);
    },
  },
  {
    title: 'The list of a `fixed_placement` must not be empty',
    at: type('PlacementModifier'),
    update: (modifier) => {
      const { positions, type } = modifier;
      if (!isSameId(type, 'fixed_placement')) return;
      if (!Array.isArray(positions) || positions.length > 0) return;
      // Both place nothing.
      replaceProperties(modifier, Object.entries({ type: 'minecraft:count', count: 0 }));
    },
    mentions: ['positions'],
  },
];

export const reportDistantPlacements = customOperation(
  'Report placed features that choose positions outside of the neighboring chunks',
  (context) => {
    const usedByBiomes = findFeaturesOfBiomes(context);
    for (const { id, path } of context.resources('worldgen/placed_feature')) {
      const feature = context.readJson(path);
      if (!isObject(feature) || !Array.isArray(feature.placement)) continue;
      const domain = findDomain(feature.placement);
      if (!domain || (domain.min >= ALLOWED_DOMAIN.min && domain.max <= ALLOWED_DOMAIN.max)) {
        continue;
      }
      const message =
        'This placed feature can choose positions outside of the neighboring chunks. The game no longer loads biomes that contain such features. Reduce the horizontal offsets.';
      const report = context.reportAt(path);
      // Vanilla biomes contain the vanilla features.
      if (usedByBiomes.has(id) || id.startsWith('minecraft:')) report.unsupported(message);
      else report.warning(message);
    }
  },
);

/** Cuboids used to be one block larger than their size. */
function increaseSize(cuboid: DataObject, field: string, report: Reporter): void {
  const size = mapIntProvider(cuboid[field], (value) => value + 1);
  const range = rangeOfIntProvider(size);
  if (size === undefined || !range || range.max > MAX_CUBOID_SIZE) {
    report.unsupported(
      `The size of cuboid placements now includes the last block and is limited to ${MAX_CUBOID_SIZE}. Increase \`${field}\` by 1 or use a smaller cuboid.`,
    );
    return;
  }
  cuboid[field] = size;
}

function findFeaturesOfBiomes(context: PatchContext): Set<string> {
  const ids = new Set<string>();
  for (const { path } of context.resources('worldgen/biome')) {
    visitObjects(context.readJson(path) ?? {}, ({ features }) => {
      if (!Array.isArray(features)) return;
      for (const id of features.flat()) if (typeof id === 'string') ids.add(withNamespace(id));
    });
  }
  return ids;
}

/** Calculates the possible positions like the game does. Returns undefined if it is unknown. */
function findDomain(placement: DataValue[]): Domain | undefined {
  let domain: Domain | undefined = { min: 0, max: 0 };
  for (const modifier of placement) {
    if (!domain || !isObject(modifier)) return undefined;
    domain = modifyDomain(domain, modifier);
  }
  return domain;
}

function modifyDomain({ min, max }: Domain, modifier: DataObject): Domain | undefined {
  const isType = (type: string) => isSameId(modifier.type, type);
  if (isType('in_square')) return { min, max: max + 15 };
  if (isType('cuboid')) {
    const size = rangeOfIntProvider(modifier.xz_size);
    return size && { min, max: max + size.max - 1 };
  }
  if (isType('offset')) {
    const offset = combineRanges([rangeOfIntProvider(modifier.x), rangeOfIntProvider(modifier.z)]);
    return offset && { min: min + offset.min, max: max + offset.max };
  }
  if (isType('randomly_selected') && Array.isArray(modifier.placements)) {
    return combineRanges(
      modifier.placements.map((choice) =>
        isObject(choice) ? modifyDomain({ min, max }, choice) : undefined,
      ),
    );
  }
  if (isType('fixed_placement')) return { min: startOfChunk(min), max: startOfChunk(max) + 15 };
  return { min, max };
}

function startOfChunk(position: number): number {
  return Math.floor(position / 16) * 16;
}
