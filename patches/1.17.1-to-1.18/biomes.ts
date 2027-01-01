import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type PatchContext,
  type Reporter,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { MERGED_BIOMES } from './biome-ids.ts';
import { FeatureConverter } from './features.ts';
import {
  FEATURE_ORDER,
  PLACED_IN_POOLS,
  REPLACED_FEATURES,
  UNDECORATED_FEATURES,
} from './vanilla-features.ts';
import { VANILLA_SHAPES, VANILLA_SURFACES } from './vanilla-terrain.ts';

const VANILLA_PLACED = new Set([...FEATURE_ORDER.flat(), ...PLACED_IN_POOLS]);

/** The generation step for springs was added before the last two steps. */
const FLUID_SPRINGS = 8;

/** Converts biomes, configured features and template pools, which refer to each other. */
export function convertBiomesAndFeatures(context: PatchContext): void {
  const features = new FeatureConverter(context);
  const placed = new Set<string>();
  const order = new FeatureOrder();

  for (const file of context.resources('worldgen/biome')) {
    const biome = context.readJson(file.path);
    if (!isObject(biome)) continue;
    const report = context.reportAt(file.path);
    removeTerrainSettings(biome, file.id, report);
    if (Array.isArray(biome.features)) {
      const steps = biome.features.map((step, index) =>
        convertStep(step, `${file.id}/${index}`, features, placed, report),
      );
      if (steps.length > FLUID_SPRINGS) steps.splice(FLUID_SPRINGS, 0, []);
      biome.features = steps;
      order.check(file.id, steps, report);
    }
    context.writeJson(file.path, biome);
    if (Object.hasOwn(MERGED_BIOMES, withoutDefaultNamespace(file.id))) {
      report.warning(
        `Vanilla no longer uses the biome "${file.id}". Apply your changes to "minecraft:${MERGED_BIOMES[withoutDefaultNamespace(file.id)]}" if necessary.`,
      );
    }
  }
  features.convertFiles(placed);
  convertTemplatePools(context, features);
}

function removeTerrainSettings(biome: DataObject, id: string, report: Reporter): void {
  const { depth, scale, surface_builder: surface, player_spawn_friendly, ...rest } = biome;
  for (const key of Object.keys(biome)) if (!(key in rest)) delete biome[key];

  const isConverted = depth === undefined && scale === undefined && surface === undefined;
  if (id.startsWith('minecraft:')) {
    if (!isConverted && !isVanillaTerrain(id, depth, scale, surface)) {
      report.warning(
        `This datapack changes the terrain or the surface of a vanilla biome (\`depth\`: ${depth}, \`scale\`: ${scale}, \`surface_builder\`: ${describe(surface)}). They are now part of the noise settings, so the biome looks like the vanilla one. Change the \`surface_rule\` of the noise settings instead.`,
      );
    }
    return;
  }
  if (!isConverted) {
    report.unsupported(
      `Biomes no longer define their terrain and surface (\`depth\`: ${depth}, \`scale\`: ${scale}, \`surface_builder\`: ${describe(surface)}). No dimension of this datapack uses this biome, so it is unknown where to move them. Add a \`surface_rule\` for this biome to the noise settings of the dimension that uses it.`,
    );
  }
}

function isVanillaTerrain(
  id: string,
  depth: DataValue | undefined,
  scale: DataValue | undefined,
  surface: DataValue | undefined,
): boolean {
  const name = withoutDefaultNamespace(id);
  const shape = VANILLA_SHAPES.find(([, , biomes]) => biomes.includes(name));
  const [builder = 'grass'] =
    Object.entries(VANILLA_SURFACES).find(([, biomes]) => biomes.includes(name)) ?? [];
  const isEqual = (value: DataValue | undefined, vanilla: number | undefined) =>
    vanilla !== undefined && Math.abs((asNumber(value) ?? 0) - vanilla) < 1e-5;
  return isEqual(depth, shape?.[0]) && isEqual(scale, shape?.[1]) && isSameId(surface, builder);
}

function describe(value: DataValue | undefined): string {
  return typeof value === 'string' ? `"${value}"` : 'inline';
}

function convertStep(
  step: DataValue,
  name: string,
  features: FeatureConverter,
  placed: Set<string>,
  report: Reporter,
): string[] {
  if (!Array.isArray(step)) return [];
  const repeated = step.filter((id, index) => typeof id === 'string' && step.indexOf(id) !== index);
  if (repeated.length > 0) {
    report.warning(
      `A step can no longer contain a feature twice, so these repetitions were removed: ${repeated.join(', ')}. Increase the \`count\` of the placed features instead.`,
    );
  }
  const removed: string[] = [];
  const ids = step.flatMap((feature, index) => {
    if (typeof feature !== 'string') {
      const id = `${name}_${index}`;
      features.writePlaced(id, features.resolve(feature, report));
      return [id];
    }
    const id = withNamespace(feature);
    if (features.has(id)) {
      placed.add(id);
      if (!id.startsWith('minecraft:')) return [feature];
    }
    if (!id.startsWith('minecraft:')) return [feature];
    const vanilla = withoutDefaultNamespace(id);
    const replacements = REPLACED_FEATURES[vanilla];
    if (replacements) return replacements.map(withNamespace);
    if (VANILLA_PLACED.has(vanilla) || features.has(id)) return [feature];
    if (Object.values(UNDECORATED_FEATURES).some((names) => names.includes(vanilla))) {
      const copy = `${name}_${index}`;
      features.writePlaced(copy, features.resolve(feature, report));
      return [copy];
    }
    removed.push(vanilla);
    return [];
  });
  if (removed.length > 0) {
    report.warning(
      `These vanilla features were removed, so this biome no longer contains them: ${removed.join(', ')}.`,
    );
  }
  return sortVanillaFeatures([...new Set(ids)]);
}

/** Puts the vanilla features in their new order and keeps the positions of all others. */
function sortVanillaFeatures(ids: string[]): string[] {
  const position = (id: string) => VANILLA_ORDER.indexOf(withNamespace(id));
  const sorted = ids
    .filter((id) => position(id) >= 0)
    .sort((left, right) => position(left) - position(right));
  return ids.map((id) => (position(id) >= 0 ? sorted.shift()! : id));
}

const VANILLA_ORDER = FEATURE_ORDER.flat().map(withNamespace);

/** The game refuses to load biomes that list the same features in a different order. */
class FeatureOrder {
  /** For every step and pair of features, the biome that lists them in this order. */
  readonly #pairs = new Map<string, string>();

  check(biome: string, steps: string[][], report: Reporter): void {
    for (const [step, ids] of steps.entries()) {
      for (const [index, first] of ids.entries()) {
        for (const second of ids.slice(index + 1)) {
          const other = this.#pairs.get(`${step} ${second} ${first}`);
          if (other !== undefined) {
            report.unsupported(
              `All biomes of a dimension must list their features in the same order, but "${first}" is before "${second}" here and after it in "${other}". Change one of the biomes, or the game will not load the dimension.`,
            );
            return;
          }
          this.#pairs.set(`${step} ${first} ${second}`, biome);
        }
      }
    }
  }
}

/** Template pools refer to placed features now, which must not check the biome. */
function convertTemplatePools(context: PatchContext, features: FeatureConverter): void {
  for (const file of context.resources('worldgen/template_pool')) {
    const pool = context.readJson(file.path);
    if (!isObject(pool) || !Array.isArray(pool.elements)) continue;
    const report = context.reportAt(file.path);
    const convertElement = (element: DataValue | undefined): void => {
      if (!isObject(element)) return;
      if (Array.isArray(element.elements)) element.elements.forEach(convertElement);
      if (!isSameId(element.element_type, 'feature_pool_element')) return;
      const { feature = '' } = element;
      const isVanilla =
        typeof feature === 'string' &&
        !features.has(withNamespace(feature)) &&
        PLACED_IN_POOLS.includes(withoutDefaultNamespace(feature));
      if (!isVanilla) element.feature = { ...features.resolve(feature, report) };
    };
    for (const entry of pool.elements) if (isObject(entry)) convertElement(entry.element);
    context.writeJson(file.path, pool);
  }
}
