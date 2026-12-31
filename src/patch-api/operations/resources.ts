import { type DataValue, isObject } from '../../formats/data.ts';
import type { ResourceFile } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';

/**
 * Renames registry directories in every namespace. Paths are relative to the namespace.
 *
 * @example renameDirectories({ recipes: 'recipe', 'tags/items': 'tags/item' })
 */
export function renameDirectories(directories: Record<string, string>): Operation {
  return {
    title: `Rename directories: ${Object.entries(directories)
      .map(([from, to]) => `\`${from}\` → \`${to}\``)
      .join(', ')}`,
    apply(context) {
      for (const [from, to] of Object.entries(directories)) {
        for (const file of context.resources(from)) {
          context.move(file.path, replaceRegistry(file, to));
        }
      }
      reportFilters(context.readJson('pack.mcmeta'), Object.keys(directories), (message) =>
        context.reportAt('pack.mcmeta').unsupported(message),
      );
    },
  };
}

function replaceRegistry(file: ResourceFile, registry: string): string {
  const namespace = file.id.slice(0, file.id.indexOf(':'));
  const prefix = `data/${namespace}/`;
  const start = file.path.indexOf(prefix) + prefix.length;
  return file.path.slice(0, start) + registry + file.path.slice(start + file.registry.length);
}

/** Pack filters contain regular expressions, which cannot be rewritten reliably. */
function reportFilters(
  metadata: DataValue | undefined,
  directories: string[],
  report: (message: string) => void,
): void {
  const filter = isObject(metadata) ? metadata.filter : undefined;
  const block = isObject(filter) && Array.isArray(filter.block) ? filter.block : [];
  for (const entry of block) {
    const path = isObject(entry) ? entry.path : undefined;
    if (typeof path !== 'string') continue;
    if (directories.some((directory) => path.includes(directory))) {
      report(
        `The filter pattern "${path}" refers to a directory that was renamed. Update it manually.`,
      );
    }
  }
}

/**
 * Moves individual resources within their registry.
 *
 * @example moveResources('loot_table', { 'minecraft:old': 'minecraft:new/location' })
 */
export function moveResources(registry: string, ids: Record<string, string>): Operation {
  return {
    title: `Move ${registry} resources: ${Object.entries(ids)
      .map(([from, to]) => `\`${from}\` → \`${to}\``)
      .join(', ')}`,
    apply(context) {
      for (const file of context.resources(registry)) {
        const target = ids[file.id];
        if (!target) continue;
        const [fromNamespace, fromPath] = file.id.split(':') as [string, string];
        const [toNamespace, toPath] = target.split(':') as [string, string];
        const suffix = `data/${fromNamespace}/${registry}/${fromPath}`;
        const start = file.path.indexOf(suffix);
        const extension = file.path.slice(start + suffix.length);
        context.move(
          file.path,
          `${file.path.slice(0, start)}data/${toNamespace}/${registry}/${toPath}${extension}`,
        );
      }
    },
  };
}
