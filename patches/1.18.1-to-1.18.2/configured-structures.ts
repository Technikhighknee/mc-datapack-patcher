import {
  type DataObject,
  type PatchContext,
  type Reporter,
  withoutDefaultNamespace,
} from '#patch-api';
import { isVanillaStructure } from './structure-ids.ts';
import { addToStructureSet } from './structure-sets.ts';

/** Structure types whose surroundings were adapted to the terrain. */
const ADAPTS_NOISE = ['nether_fossil', 'pillager_outpost', 'stronghold', 'village'];

/** Vanilla structures whose biome tag has another name. */
const BIOME_TAGS: Record<string, string> = {
  fortress: 'nether_fortress',
  jungle_pyramid: 'jungle_temple',
  mansion: 'woodland_mansion',
  monument: 'ocean_monument',
  ruined_portal: 'ruined_portal_standard',
};

/** Mobs that spawned in structures of these types. */
const SPAWN_OVERRIDES: Record<string, () => DataObject> = {
  fortress: () => ({
    monster: spawns('piece', [
      spawner('blaze', 10, 2, 3),
      spawner('zombified_piglin', 5, 4, 4),
      spawner('wither_skeleton', 8, 5, 5),
      spawner('skeleton', 2, 5, 5),
      spawner('magma_cube', 3, 4, 4),
    ]),
  }),
  monument: () => ({
    axolotls: spawns('full', []),
    monster: spawns('full', [spawner('guardian', 1, 2, 4)]),
    underground_water_creature: spawns('full', []),
  }),
  pillager_outpost: () => ({ monster: spawns('full', [spawner('pillager', 1, 1, 1)]) }),
  swamp_hut: () => ({
    creature: spawns('piece', [spawner('cat', 1, 1, 1)]),
    monster: spawns('piece', [spawner('witch', 1, 1, 1)]),
  }),
};

/** Adds the settings that were hard-coded per structure type. */
export function convertConfiguredStructure(
  structure: DataObject,
  id: string,
  context: PatchContext,
  report: Reporter,
): void {
  const type = typeof structure.type === 'string' ? withoutDefaultNamespace(structure.type) : '';
  const name = withoutDefaultNamespace(id);
  const tag = id.replace(':', ':has_structure/');
  if (isVanillaStructure(name)) {
    structure.biomes = `#minecraft:has_structure/${BIOME_TAGS[name] ?? name}`;
  } else if (context.resources('tags/worldgen/biome').some((file) => file.id === tag)) {
    // The patch to 1.18 writes this tag if biomes contained the structure.
    structure.biomes = `#${tag}`;
    addToStructureSet(context, type, id);
  } else {
    structure.biomes = [];
    report.warning(
      'No biome contains this structure, so it does not generate naturally, as before. To change that, list the `biomes` and add the structure to a structure set.',
    );
  }
  if (ADAPTS_NOISE.includes(type)) structure.adapt_noise = true;
  structure.spawn_overrides = SPAWN_OVERRIDES[type]?.() ?? {};
}

function spawns(boundingBox: string, spawners: DataObject[]): DataObject {
  return { bounding_box: boundingBox, spawns: spawners };
}

function spawner(type: string, weight: number, minCount: number, maxCount: number): DataObject {
  return { type: `minecraft:${type}`, weight, minCount, maxCount };
}
