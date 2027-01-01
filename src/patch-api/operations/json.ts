import { type DataObject, type DataValue, renameKey, visitObjects } from '../../formats/data.ts';
import { type CreateTag, createTag } from '../generated-tags.ts';
import { isSameId } from '../identifiers.ts';
import type { PatchContext, Reporter, ResourceFile } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';

export interface JsonLocation {
  file: ResourceFile;
  report: Reporter;
  /** Creates a tag with several entries and returns a reference to it. */
  createTag: CreateTag;
}

/** Selects JSON files by registry directory. Omit it to select all JSON files. */
export type RegistrySelection = string | string[] | undefined;

/** Applies a transformation to JSON files. Return a value to replace the document. */
export function updateJson(options: {
  title: string;
  in: RegistrySelection;
  // biome-ignore lint/suspicious/noConfusingVoidType: transformations that only mutate return nothing
  update: (json: DataValue, location: JsonLocation) => DataValue | void;
}): Operation {
  return {
    title: options.title,
    apply(context) {
      forEachJson(context, options.in, (json, location) => options.update(json, location) ?? json);
    },
  };
}

/**
 * Applies a transformation to every JSON object, at any depth, that matches `where`.
 *
 * @example
 * updateObjects({
 *   title: 'Rename the `looting_enchant` function',
 *   in: 'loot_table',
 *   where: { function: 'minecraft:looting_enchant' },
 *   update: (lootFunction) => { lootFunction.function = 'minecraft:enchanted_count_increase'; },
 * })
 */
export function updateObjects(options: {
  title: string;
  in: RegistrySelection;
  /** Properties that must have the given identifier. The `minecraft` namespace is optional. */
  where?: Record<string, string>;
  // biome-ignore lint/suspicious/noConfusingVoidType: transformations that only mutate return nothing
  update: (object: DataObject, location: JsonLocation) => DataValue | void;
}): Operation {
  const conditions = Object.entries(options.where ?? {});
  return updateJson({
    title: options.title,
    in: options.in,
    update: (json, location) =>
      visitObjects(json, (object) =>
        conditions.every(([key, id]) => isSameId(object[key], id))
          ? options.update(object, location)
          : undefined,
      ),
  });
}

/** Renames a property of all matching objects while keeping its position. */
export function renameProperty(options: {
  in: RegistrySelection;
  where?: Record<string, string>;
  from: string;
  to: string;
}): Operation {
  return updateObjects({
    title: `Rename the property \`${options.from}\` to \`${options.to}\``,
    in: options.in,
    where: options.where,
    update: (object) => void renameKey(object, options.from, options.to),
  });
}

export function forEachJson(
  context: PatchContext,
  registries: RegistrySelection,
  update: (json: DataValue, location: JsonLocation) => DataValue,
): void {
  const selection = registries === undefined ? [undefined] : [registries].flat();
  for (const file of selection.flatMap((registry) => context.resources(registry))) {
    if (!file.path.endsWith('.json')) continue;
    const json = context.readJson(file.path);
    if (json === undefined) continue;
    const location: JsonLocation = {
      file,
      report: context.reportAt(file.path),
      createTag: (...tag) => createTag(context, ...tag),
    };
    context.writeJson(file.path, update(json, location));
  }
}
