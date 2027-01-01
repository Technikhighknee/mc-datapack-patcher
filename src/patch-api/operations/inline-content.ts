import { type DataObject, isObject } from '../../formats/data.ts';
import type { PatchContext, ResourceFile } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';

interface InlineContent {
  title: string;
  /** The directory of the files with the content. */
  in: string;
  /** The properties that lead to the content. */
  at: readonly string[];
  /** The directory for the new files. */
  to: string;
  /** Which objects are such content, if others are possible. */
  where?: (content: DataObject) => boolean;
}

/**
 * Moves content that files define inline to files of their own, and refers to these instead.
 *
 * @example moveInlineContent({ title: 'Move dimension types', in: 'dimension', at: ['type'], to: 'dimension_type' })
 */
export function moveInlineContent({ title, in: from, at, to, where }: InlineContent): Operation {
  return {
    title,
    apply(context) {
      for (const file of context.resources(from)) {
        // The game does not read others, such as files that were disabled.
        if (!file.path.endsWith('.json')) continue;
        const json = context.readJson(file.path);
        let parent = json;
        for (const key of at.slice(0, -1)) parent = isObject(parent) ? parent[key] : undefined;
        const name = at.at(-1)!;
        const content = isObject(parent) ? parent[name] : undefined;
        if (!isObject(parent) || !isObject(content) || (where && !where(content))) continue;
        parent[name] = createFile(context, file, to, content);
        context.writeJson(file.path, json!);
      }
    },
  };
}

/** Names the new file after the file with the content, and returns its identifier. */
function createFile(
  context: PatchContext,
  { id, path, registry }: ResourceFile,
  directory: string,
  content: DataObject,
): string {
  const [namespace, name] = id.split(':');
  const start = path.lastIndexOf(`data/${namespace}/${registry}/${name}`);
  const base = `${path.slice(0, start)}data/${namespace}/${directory}/${name}`;
  let suffix = '';
  while (context.exists(`${base}${suffix}.json`)) suffix += '_inline';
  context.writeJson(`${base}${suffix}.json`, content);
  return id + suffix;
}
