import {
  type DataObject,
  type DataValue,
  isObject,
  type PatchContext,
  type ResourceFile,
  withNamespace,
} from '#patch-api';
import {
  convertDensityFunction,
  convertInitialDensity,
  dependsOnSettings,
  readTerrainSettings,
} from './density-functions.ts';
import { VANILLA_FUNCTIONS } from './vanilla-functions.ts';

/** Functions that do not depend on noise settings are converted without any. */
const NO_TERRAIN = readTerrainSettings({});

/** Where players spawned, which was the same for all noise settings. */
const SPAWN_TARGET = [
  [-1, -0.16],
  [0.16, 1],
].map((weirdness) => ({
  temperature: [-1, 1],
  humidity: [-1, 1],
  continentalness: [-0.11, 1],
  erosion: [-1, 1],
  weirdness,
  depth: 0,
  offset: 0,
}));

/**
 * Noise settings contained slides, sampling and the terrain shaper, which the density functions
 * of the router used. The functions must now contain these values, so every noise settings file
 * gets its own copy of the functions that need them.
 */
export function convertNoiseSettings(context: PatchContext): void {
  const functions = new Functions(context);
  for (const file of context.resources('worldgen/noise_settings')) {
    const settings = context.readJson(file.path);
    if (!isObject(settings) || !isObject(settings.noise)) continue;
    if (!isObject(settings.noise_router)) continue;
    const terrain = readTerrainSettings(settings.noise);
    const router = functions.specialize(settings.noise_router, file, (definition) =>
      convertDensityFunction(definition, terrain),
    ) as DataObject;
    router.initial_density_without_jaggedness = convertInitialDensity(
      router.initial_density_without_jaggedness ?? 0,
      terrain,
    );
    settings.noise_router = router;
    settings.spawn_target = structuredClone(SPAWN_TARGET);
    for (const key of ['sampling', 'top_slide', 'bottom_slide', 'terrain_shaper']) {
      delete settings.noise[key];
    }
    context.writeJson(file.path, settings);
  }
  functions.write();
}

/** Creates copies of density functions for the noise settings that use them. */
class Functions {
  readonly #context: PatchContext;
  readonly #files = new Map<string, ResourceFile>();
  readonly #originals = new Map<string, DataValue>();
  readonly #copies = new Map<string, DataValue>();
  readonly #used = new Set<string>();

  constructor(context: PatchContext) {
    this.#context = context;
    for (const [id, definition] of Object.entries(VANILLA_FUNCTIONS)) {
      this.#originals.set(id, definition);
    }
    for (const file of context.resources('worldgen/density_function')) {
      const definition = context.readJson(file.path);
      if (definition === undefined) continue;
      this.#files.set(file.id, file);
      this.#originals.set(file.id, definition);
    }
  }

  /** Converts a definition and creates copies of the functions it refers to. */
  specialize(
    definition: DataValue,
    settings: ResourceFile,
    convert: (definition: DataValue) => DataValue,
  ): DataValue {
    const copies = new Map<string, string>();
    const copyOf = (id: string): string => {
      if (!this.#isDependent(id)) return id;
      const existing = copies.get(id);
      if (existing) return existing;
      const copy = this.#copyId(id, settings);
      copies.set(id, copy);
      this.#used.add(id);
      const original = structuredClone(this.#originals.get(id)!);
      this.#copies.set(copy, mapReferences(convert(original), copyOf));
      return copy;
    };
    return mapReferences(convert(definition), copyOf);
  }

  /** Replaces the originals with their copies. */
  write(): void {
    for (const [id, file] of this.#files) {
      if (!this.#isDependent(id)) {
        this.#context.writeJson(
          file.path,
          convertDensityFunction(this.#originals.get(id)!, NO_TERRAIN),
        );
      } else if (this.#used.has(id)) {
        this.#context.delete(file.path);
      } else {
        this.#context
          .reportAt(file.path)
          .unsupported(
            'This density function depends on noise settings, but no noise settings in this datapack use it. Replace `slide`, `old_blended_noise` and `terrain_shaper_spline` with their new formats.',
          );
      }
    }
    for (const [id, definition] of this.#copies) {
      this.#context.writeJson(functionPath(id), definition);
    }
  }

  #isDependent(id: string, visited = new Set<string>()): boolean {
    const definition = this.#originals.get(id);
    if (definition === undefined || visited.has(id)) return false;
    visited.add(id);
    return (
      dependsOnSettings(definition) ||
      references(definition).some((reference) => this.#isDependent(reference, visited))
    );
  }

  /** `overworld/depth` becomes `<noise settings>/depth`. */
  #copyId(id: string, settings: ResourceFile): string {
    const path = id.slice(id.indexOf(':') + 1);
    const short = `${settings.id}/${path.slice(path.lastIndexOf('/') + 1)}`;
    const isFree = !this.#copies.has(short) && (!this.#files.has(short) || short === id);
    return isFree ? short : `${settings.id}/${id.replace(':', '/')}`;
  }
}

function references(definition: DataValue): string[] {
  const ids: string[] = [];
  mapReferences(definition, (id) => {
    ids.push(id);
    return id;
  });
  return ids;
}

/** Replaces the identifiers of density functions, but not those of noises. */
function mapReferences(value: DataValue, map: (id: string) => string): DataValue {
  if (typeof value === 'string') {
    const mapped = map(withNamespace(value));
    return mapped === withNamespace(value) ? value : mapped;
  }
  if (Array.isArray(value)) return value.map((item) => mapReferences(item, map));
  if (!isObject(value) || isShift(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      child === undefined || key === 'type' || key === 'noise' ? child : mapReferences(child, map),
    ]),
  );
}

/** The `argument` of these functions is a noise. */
function isShift({ type }: DataObject): boolean {
  return typeof type === 'string' && /^(?:minecraft:)?shift(?:_a|_b)?$/.test(type);
}

function functionPath(id: string): string {
  const [namespace, path] = id.split(':');
  return `data/${namespace}/worldgen/density_function/${path}.json`;
}
