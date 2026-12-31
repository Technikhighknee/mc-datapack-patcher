import {
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Operation,
  type PatchContext,
  type Reporter,
  replaceProperties,
  updateCommandData,
  updateObjects,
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

export const convertPlacements: Operation[] = [
  updateObjects({
    title: 'Convert the placement modifiers `cuboid` and `fixed_placement`',
    in: 'worldgen',
    update: (modifier, { report }) => convertModifier(modifier, report),
  }),
  updateCommandData({
    title: 'Convert these placement modifiers in commands',
    commands: ['place'],
    update: (modifier, { report }) => convertModifier(modifier, report),
  }),
  customOperation(
    'Report placed features that choose positions outside of the neighboring chunks',
    reportDistantPlacements,
  ),
];

function convertModifier(modifier: DataObject, report: Reporter): void {
  if (isSameId(modifier.type, 'cuboid')) {
    for (const size of ['xz_size', 'y_size']) increaseSize(modifier, size, report);
  }
  const { positions, type } = modifier;
  if (isSameId(type, 'fixed_placement') && Array.isArray(positions) && positions.length === 0) {
    // An empty list is no longer allowed. Both place nothing.
    replaceProperties(modifier, Object.entries({ type: 'minecraft:count', count: 0 }));
  }
}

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

function reportDistantPlacements(context: PatchContext): void {
  const usedByBiomes = findFeaturesOfBiomes(context);
  for (const { id, path } of context.resources('worldgen/placed_feature')) {
    const feature = context.readJson(path);
    if (!isObject(feature) || !Array.isArray(feature.placement)) continue;
    const domain = findDomain(feature.placement);
    if (!domain || (domain.min >= ALLOWED_DOMAIN.min && domain.max <= ALLOWED_DOMAIN.max)) continue;
    const message =
      'This placed feature can choose positions outside of the neighboring chunks. The game no longer loads biomes that contain such features. Reduce the horizontal offsets.';
    const report = context.reportAt(path);
    // Vanilla biomes contain the vanilla features.
    if (usedByBiomes.has(id) || id.startsWith('minecraft:')) report.unsupported(message);
    else report.warning(message);
  }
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
