import {
  type DataObject,
  isObject,
  type PatchContext,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { MERGED_BIOMES, RENAMED_BIOMES } from './biome-ids.ts';
import { VANILLA_STRUCTURES } from './vanilla-structures.ts';

const REMOVED_BIOME = 'deep_warm_ocean';

/** Which biomes get or lose a structure. */
interface Changes {
  added: Set<string>;
  removed: Set<string>;
}

/**
 * Biomes listed their structures before. Since 1.18.2, structures choose their biomes with a tag.
 * In between, this was impossible. This writes the tags already, which 1.18 and 1.18.1 ignore.
 */
export function moveStructuresOfBiomes(context: PatchContext): void {
  const changes = new Map<string, Changes>();
  const changesOf = (structure: string): Changes => {
    const known = changes.get(structure) ?? { added: new Set(), removed: new Set() };
    changes.set(structure, known);
    return known;
  };
  for (const { id, path } of context.resources('worldgen/biome')) {
    const biome = context.readJson(path);
    if (!isObject(biome) || !Array.isArray(biome.starts)) continue;
    const report = context.reportAt(path);
    const starts = new Set<string>();
    for (const start of biome.starts) {
      if (typeof start === 'string') starts.add(withNamespace(start));
      else {
        report.unsupported(
          'Biomes can no longer contain structures. Move this structure to a file in `worldgen/configured_structure_feature` and add the biome to its tag.',
        );
      }
    }
    delete biome.starts;
    context.writeJson(path, biome);

    const name = withoutDefaultNamespace(id);
    // The game no longer generates these biomes, so their structures have no effect.
    if (Object.hasOwn(MERGED_BIOMES, name) || name === REMOVED_BIOME) continue;
    const current = withNamespace(RENAMED_BIOMES[name] ?? name);
    const before = structuresOf(name);
    const added = [...starts].filter((structure) => !before.has(structure));
    const removed = [...before].filter((structure) => !starts.has(structure));
    for (const structure of added) changesOf(structure).added.add(current);
    for (const structure of removed) changesOf(structure).removed.add(current);
    if (added.length > 0 || removed.length > 0) {
      report.info(
        'The structures of this biome are now in biome tags with the name `has_structure/...`. Minecraft 1.18 and 1.18.1 cannot generate them differently from the vanilla biomes. Later versions can.',
      );
    }
  }
  for (const [structure, change] of changes) writeTag(context, structure, change);
}

function structuresOf(biome: string): Set<string> {
  return new Set(
    Object.entries(VANILLA_STRUCTURES).flatMap(([structure, { before }]) =>
      before.includes(biome) ? [withNamespace(structure)] : [],
    ),
  );
}

function writeTag(context: PatchContext, structure: string, { added, removed }: Changes): void {
  const [namespace, name] = structure.split(':');
  const vanilla = VANILLA_STRUCTURES[withoutDefaultNamespace(structure)];
  const others = (vanilla?.after ?? []).map(withNamespace);
  const isReduced = others.some((biome) => removed.has(biome));
  const values = [
    ...(isReduced ? others.filter((biome) => !removed.has(biome)) : []),
    ...[...added].filter((biome) => !others.includes(biome)),
  ];
  if (values.length === 0 && !isReduced) return;
  const tag: DataObject = isReduced ? { replace: true, values } : { values };
  const file = `${vanilla?.tag ?? name}.json`;
  context.writeJson(`data/${namespace}/tags/worldgen/biome/has_structure/${file}`, tag);
}
