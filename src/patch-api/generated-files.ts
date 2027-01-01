import type { DataValue } from '../formats/data.ts';
import { compareVersions } from '../minecraft/versions.ts';
import { checksum } from './generated-tags.ts';
import { withNamespace } from './identifiers.ts';
import type { PatchContext, ResourceFile } from './patch-context.ts';

/** Functions that no author wrote are in a namespace of their own, like generated tags. */
const NAMESPACE = 'datapack_patcher';

/**
 * Puts commands that replace a single one into a function and returns what to write after
 * `function`: its identifier, and its arguments if the commands contain placeholders of a macro.
 */
export type CreateFunction = (commands: readonly string[]) => string;

/**
 * Creates functions for the commands of one file, e.g. `datapack_patcher:example/tick_1`. Equal
 * commands of the file share a function.
 */
export function functionsFor(context: PatchContext, file: ResourceFile): CreateFunction {
  const known = new Map<string, string>();
  let count = 0;
  const directory = directoryOf(context, 'function');
  return (commands) => {
    const lines = commands.map((command) => (command.includes('$(') ? `$${command}` : command));
    const content = `${lines.join('\n')}\n`;
    const names = new Set([...content.matchAll(/\$\((\w+)\)/g)].map(([, name]) => name!));
    const values = [...names].map((name) => `${name}:"$(${name})"`);
    const call = (id: string) => (values.length === 0 ? id : `${id} {${values.join(',')}}`);
    const existing = known.get(content);
    if (existing) return call(existing);
    const origin = file.id.replace(':', '/');
    let name: string;
    let path: string;
    do {
      name = `${origin}_${++count}`;
      path = `data/${NAMESPACE}/${directory}/${name}.mcfunction`;
    } while (context.exists(path));
    context.writeText(path, content);
    const id = `${NAMESPACE}:${name}`;
    known.set(content, id);
    return call(id);
  };
}

/** Creates a predicate and returns its identifier, e.g. `createPredicate('has_stick', json)`. */
export type CreatePredicate = (name: string, predicate: DataValue) => string;

/** Equal predicates share a file, because their name depends on their content. */
export function createPredicate(context: PatchContext, name: string, predicate: DataValue): string {
  const id = `${name}_${checksum(JSON.stringify(predicate))}`;
  context.writeJson(`data/${NAMESPACE}/${directoryOf(context, 'predicate')}/${id}.json`, predicate);
  return `${NAMESPACE}:${id}`;
}

/** Returns where a file with the given identifier belongs in the target version. */
export function resourcePath(context: PatchContext, registry: string, id: string): string {
  const [namespace, name] = withNamespace(id).split(':');
  return `data/${namespace}/${directoryOf(context, registry)}/${name}.json`;
}

/** Creates a file without a hash in its name, because its content is always the same. */
export function createResource(
  context: PatchContext,
  registry: string,
  name: string,
  content: DataValue,
): string {
  context.writeJson(`data/${NAMESPACE}/${directoryOf(context, registry)}/${name}.json`, content);
  return `${NAMESPACE}:${name}`;
}

/** These directories had plural names before 1.21. */
function directoryOf(context: PatchContext, registry: string): string {
  return compareVersions(context.versions.to, '1.21') < 0 ? `${registry}s` : registry;
}
