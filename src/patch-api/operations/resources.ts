import { isObject } from '../../formats/data.ts';
import type { PatchContext, ResourceFile } from '../patch-context.ts';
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
        for (const file of context.resources(from, { includesUnused: true })) {
          context.move(file.path, replaceRegistry(file, to));
        }
      }
      renameInFilters(context, directories);
    },
  };
}

function replaceRegistry(file: ResourceFile, registry: string): string {
  const namespace = file.id.slice(0, file.id.indexOf(':'));
  const prefix = `data/${namespace}/`;
  const start = file.path.indexOf(prefix) + prefix.length;
  return file.path.slice(0, start) + registry + file.path.slice(start + file.registry.length);
}

/**
 * Filters hide files of the game and of other datapacks with regular expressions, which search
 * anywhere in the path. `recipes/.*` also hides `advancements/recipes/...`, which was not renamed,
 * so the new expression accepts both names.
 */
function renameInFilters(context: PatchContext, directories: Record<string, string>): void {
  const metadata = context.readJson('pack.mcmeta');
  const filter = isObject(metadata) ? metadata.filter : undefined;
  const block = isObject(filter) && Array.isArray(filter.block) ? filter.block : [];
  let isChanged = false;
  for (const entry of block) {
    if (!isObject(entry) || typeof entry.path !== 'string') continue;
    const original = entry.path;
    for (const [from, to] of Object.entries(directories)) {
      const name = new RegExp(`(^\\^)?(?<![\\w/])${from}(?!\\w)`, 'g');
      entry.path = entry.path.replace(name, (_, start?: string) =>
        start ? `^${to}` : from === `${to}s` ? `${from}?` : `(?:${from}|${to})`,
      );
    }
    if (entry.path !== original) isChanged = true;
    else if (Object.keys(directories).some((directory) => original.includes(directory))) {
      context
        .reportAt('pack.mcmeta')
        .unsupported(
          `The filter pattern "${original}" refers to a directory that was renamed. Update it manually.`,
        );
    }
  }
  if (isChanged) context.writeJson('pack.mcmeta', metadata!);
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
        // The directory can have the plural name of older versions.
        const suffix = `data/${fromNamespace}/${file.registry}/${fromPath}`;
        const start = file.path.indexOf(suffix);
        const extension = file.path.slice(start + suffix.length);
        const destination = `${file.path.slice(0, start)}data/${toNamespace}/${file.registry}/${toPath}${extension}`;
        const isConflict =
          context.exists(destination) &&
          context.readText(destination) !== context.readText(file.path);
        if (isConflict && mergeTags(context, file, destination)) context.delete(file.path);
        else if (isConflict) {
          context
            .reportAt(file.path)
            .warning(
              `Minecraft renamed \`${file.id}\` to \`${target}\`. The datapack contains both, so this file was kept but no longer replaces a file of the game. Delete it if it is not needed.`,
            );
        } else context.move(file.path, destination);
      }
    },
  };
}

/** Both tags can add entries, so a single file has to contain all of them. */
function mergeTags(context: PatchContext, file: ResourceFile, destination: string): boolean {
  if (!file.registry.startsWith('tags/')) return false;
  const [from, to] = [context.readJson(file.path), context.readJson(destination)];
  if (!isObject(from) || !isObject(to)) return false;
  if (!Array.isArray(from.values) || !Array.isArray(to.values)) return false;
  const known = new Set(to.values.map((entry) => JSON.stringify(entry)));
  const missing = from.values.filter((entry) => !known.has(JSON.stringify(entry)));
  context.writeJson(destination, { ...to, values: [...to.values, ...missing] });
  return true;
}
