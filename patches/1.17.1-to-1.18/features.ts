import {
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type PatchContext,
  type Reporter,
  type ResourceFile,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { convertDecorator, hasRandomHeight, placementModifier } from './decorators.ts';
import { convertFeatureType, survives } from './feature-types.ts';
import {
  FEATURE_ORDER,
  PLACED_IN_POOLS,
  REPLACED_FEATURES,
  UNDECORATED_FEATURES,
} from './vanilla-features.ts';

/** The content of a placed feature. */
interface Placement {
  feature: DataValue;
  placement: DataObject[];
}

/** Properties of features that contain or refer to other features. */
const NESTED_FEATURES = [
  'feature',
  'default',
  'feature_true',
  'feature_false',
  'vegetation_feature',
];

const RENAMED_CONFIGURED: Record<string, string> = {
  crimson_fungi_planted: 'crimson_fungus_planted',
  warped_fungi_planted: 'warped_fungus_planted',
};

const PLACED_FEATURES = new Set([...FEATURE_ORDER.flat(), ...PLACED_IN_POOLS]);

/**
 * Decorators are no longer part of configured features. Every decorated feature becomes a
 * configured feature and a placed feature with the same identifier.
 */
export class FeatureConverter {
  readonly #context: PatchContext;
  readonly #files = new Map<string, ResourceFile>();
  readonly #placements = new Map<string, Placement>();

  constructor(context: PatchContext) {
    this.#context = context;
    for (const file of context.resources('worldgen/configured_feature')) {
      this.#files.set(file.id, file);
    }
  }

  /** Converts all files. `placed` are the features that biomes refer to. */
  convertFiles(placed: Set<string>): void {
    const written = new Set<string>();
    for (const [id, file] of this.#files) {
      const source = this.#context.readJson(file.path);
      const report = this.#context.reportAt(file.path);
      const { feature, placement } = this.#resolveFile(id);
      const isDecorated = isObject(source) && isSameId(source.type, 'decorated');
      if (isDecorated || placed.has(id)) {
        const target = vanillaTarget(id, report);
        if (written.has(target)) {
          report.unsupported(
            `Vanilla biomes use only "${target}" instead of several old features, and this datapack changes more than one of them. Combine them in this placed feature.`,
          );
          continue;
        }
        written.add(target);
        this.writePlaced(target, { feature, placement });
      }
      if (feature !== id) this.#context.delete(file.path);
    }
  }

  writePlaced(id: string, { feature, placement }: Placement): void {
    const [namespace, path] = id.split(':');
    this.#context.writeJson(`data/${namespace}/worldgen/placed_feature/${path}.json`, {
      feature,
      placement: [...placement, placementModifier('biome')],
    });
  }

  /** Whether the datapack contains this configured feature. */
  has(id: string): boolean {
    return this.#files.has(id);
  }

  #resolveFile(id: string): Placement {
    const known = this.#placements.get(id);
    if (known) return known;
    const file = this.#files.get(id)!;
    // Protects against features that contain themselves.
    this.#placements.set(id, { feature: id, placement: [] });
    const source = this.#context.readJson(file.path) ?? {};
    const converted = this.resolve(source, this.#context.reportAt(file.path));
    // Other vanilla features use configured features with the same names for something else.
    const isInline =
      id.startsWith('minecraft:') && isObject(source) && isSameId(source.type, 'decorated');
    if (isObject(converted.feature) && !isInline) {
      this.#context.writeJson(file.path, converted.feature);
      converted.feature = id;
    }
    this.#placements.set(id, converted);
    return converted;
  }

  /** Separates a configured feature or a reference to one from its placement. */
  resolve(value: DataValue, report: Reporter): Placement {
    if (typeof value === 'string') return this.#resolveReference(value, report);
    if (!isObject(value)) return { feature: value, placement: [] };
    if (isSameId(value.type, 'decorated')) return this.#resolveDecorated(value, report);

    const { feature, placement } = convertFeatureType(value, report);
    if (!isPatch(feature)) this.#convertNested(feature.config, report);
    return { feature, placement };
  }

  #resolveDecorated(decorated: DataObject, report: Reporter): Placement {
    const { feature = '', decorator } = isObject(decorated.config) ? decorated.config : {};
    const modifiers = convertDecorator(decorator, report);
    const inner = this.resolve(feature, report);
    if (hasRandomHeight(decorator) && !inner.placement.some(isHeightmap)) {
      report.warning(
        'This feature was placed at a random height, but is now always placed at the surface and can generate much more often. Add a `rarity_filter` or reduce its `count` if necessary.',
      );
    }
    return { feature: inner.feature, placement: [...modifiers, ...inner.placement] };
  }

  #resolveReference(reference: string, report: Reporter): Placement {
    const id = withNamespace(reference);
    if (this.#files.has(id)) return this.#resolveFile(id);
    const name = withoutDefaultNamespace(id);
    for (const [sapling, features] of Object.entries(UNDECORATED_FEATURES)) {
      if (!features.includes(name)) continue;
      const condition = sapling === 'none' ? undefined : survives(saplingProvider(sapling));
      return {
        feature: reference,
        placement: condition
          ? [placementModifier('block_predicate_filter', { predicate: condition })]
          : [],
      };
    }
    const renamed = RENAMED_CONFIGURED[name];
    if (renamed) return { feature: `minecraft:${renamed}`, placement: [] };
    report.unsupported(
      `The configured feature "${reference}" no longer exists with this content. Copy the vanilla feature into your datapack or refer to another one.`,
    );
    return { feature: reference, placement: [] };
  }

  /** Features inside of other features are placed features now. */
  resolveNested(value: DataValue, report: Reporter): DataValue {
    if (typeof value === 'string' && !this.#files.has(withNamespace(value))) {
      const name = withoutDefaultNamespace(value);
      const isUndecorated = Object.values(UNDECORATED_FEATURES).some((names) =>
        names.includes(name),
      );
      if (!isUndecorated && PLACED_FEATURES.has(name)) return value;
    }
    const { feature, placement } = this.resolve(value, report);
    return { feature, placement };
  }

  #convertNested(config: DataValue | undefined, report: Reporter): void {
    if (!isObject(config)) return;
    for (const key of NESTED_FEATURES) {
      const nested = config[key];
      if (nested !== undefined) config[key] = this.resolveNested(nested, report);
    }
    if (!Array.isArray(config.features)) return;
    config.features = config.features.map((entry) =>
      // Entries of `random_selector` have a chance, those of `simple_random_selector` do not.
      isObject(entry) && entry.chance !== undefined
        ? { ...entry, feature: this.resolveNested(entry.feature ?? '', report) }
        : this.resolveNested(entry, report),
    );
  }
}

/** The conversion of patches already creates placed features. */
function isPatch(feature: DataObject): boolean {
  return ['random_patch', 'flower', 'no_bonemeal_flower'].some((type) =>
    isSameId(feature.type, type),
  );
}

function isHeightmap(modifier: DataObject): boolean {
  return isSameId(modifier.type, 'heightmap');
}

function saplingProvider(sapling: string): DataObject {
  const state: DataObject = { Name: `minecraft:${sapling}` };
  if (sapling.endsWith('_sapling')) state.Properties = { stage: '0' };
  return { type: 'minecraft:simple_state_provider', state };
}

/** The placed feature that vanilla biomes use instead of an overridden vanilla feature. */
function vanillaTarget(id: string, report: Reporter): string {
  const replacements = id.startsWith('minecraft:')
    ? REPLACED_FEATURES[withoutDefaultNamespace(id)]
    : undefined;
  if (!replacements) return id;
  if (replacements.length === 1) return `minecraft:${replacements[0]}`;
  report.unsupported(
    `Vanilla biomes no longer use the feature "${id}". They use these instead: ${replacements.map(withNamespace).join(', ')}. Override these placed features if you want to change vanilla biomes.`,
  );
  return id;
}
