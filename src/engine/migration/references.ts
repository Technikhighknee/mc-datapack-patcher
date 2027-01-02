import { registriesOf } from '../../minecraft/official-registries.ts';
import {
  currentDirectoryName,
  directoryNames,
  type Registries,
} from '../../minecraft/registries.ts';
import { withNamespace } from '../../patch-api/identifiers.ts';
import type { PatchContext, ResourceFile } from '../../patch-api/patch-context.ts';
import { hiddenGameFiles, METADATA_PATH } from '../pack-metadata.ts';
import { isTypingError } from './typing-errors.ts';

/** Knows what the game and the datapack provide. */
export class References {
  private readonly registries: Registries;
  private readonly own: ReadonlySet<string>;
  private readonly namespaces: ReadonlySet<string>;
  private readonly isHidden: ((path: string) => boolean) | undefined;
  private readonly missing: ReadonlySet<string>;

  /** `missing` are files that do not count, such as `recipe minecraft:bread`. */
  constructor(
    context: PatchContext,
    registries: Registries,
    missing: ReadonlySet<string> = new Set(),
  ) {
    this.registries = registries;
    this.missing = missing;
    const files = context.resources();
    this.own = new Set(files.map(referenceTo));
    this.isHidden = hiddenGameFiles(context.readJson(METADATA_PATH));
    this.namespaces = new Set(files.map(({ id }) => namespaceOf(id)));
  }

  static of(
    context: PatchContext,
    version: string,
    missing?: ReadonlySet<string>,
  ): References | undefined {
    const registries = registriesOf(version);
    return registries && new References(context, registries, missing);
  }

  /**
   * Whether something exists, e.g. `('item', 'stick')` or `('block', '#logs')`. Undefined if it
   * cannot be decided, for example for values of macros.
   */
  exists(registry: string, id: string): boolean | undefined {
    const isTag = id.startsWith('#');
    const name = isTag ? `tags/${registry}` : registry;
    const plain = id.replace(/^[#!]/, '');
    if (!/^(?:[a-z0-9_.-]+:[a-z0-9_./-]*|[a-z0-9_./-]+)$/.test(plain)) return undefined;
    const full = plain.includes(':') ? plain : `minecraft:${plain}`;
    if (this.missing.has(`${name} ${full}`)) return false;
    if (this.own.has(`${name} ${full}`)) return true;
    const isProvided = this.registries.has(name, full);
    return isProvided && this.isHiddenFile(name, full) ? false : isProvided;
  }

  /** Whether the datapack hides a file of the game with a filter and does not replace it. */
  isHiddenFile(registry: string, id: string): boolean {
    const name = currentDirectoryName(registry);
    const full = withNamespace(id);
    const { isHidden } = this;
    if (!isHidden || !full.startsWith('minecraft:') || !this.isExtensible(name)) return false;
    if (this.own.has(`${name} ${full}`)) return false;
    const path = `${full.slice('minecraft:'.length)}.json`;
    return directoryNames(name).some(
      (directory) => this.registries.readsDirectory(directory) && isHidden(`${directory}/${path}`),
    );
  }

  /** The files of the game in a registry that the datapack hides and does not replace. */
  hiddenFiles(registry: string): string[] {
    if (!this.isHidden) return [];
    return this.registries.names(registry).filter((name) => this.isHiddenFile(registry, name));
  }

  /** Whether the game provides the entry in any version. */
  isKnown(registry: string, id: string): boolean {
    const name = id.startsWith('#') ? `tags/${registry}` : registry;
    const full = withNamespace(id.replace(/^#/, ''));
    return full.startsWith('minecraft:') && this.registries.isKnownInAnyVersion(name, full);
  }

  /**
   * What was probably meant by an identifier that does not exist. This only corrects obvious
   * typing errors: one letter differs, and nothing else has a similar name.
   */
  findSimilar(registry: string, id: string): string | undefined {
    const isTag = id.startsWith('#') || registry.startsWith('tags/');
    const name = isTag && !registry.startsWith('tags/') ? `tags/${registry}` : registry;
    const full = withNamespace(id.replace(/^#/, ''));
    const namespace = namespaceOf(full);
    // The identifier may be correct in another version.
    if (this.exists(registry, id) !== false || this.registries.isKnownInAnyVersion(name, full)) {
      return undefined;
    }
    const prefix = `${name} ${namespace}:`;
    const own = [...this.own].filter((entry) => entry.startsWith(prefix));
    const names = own.map((entry) => entry.slice(prefix.length));
    if (namespace === 'minecraft') names.push(...this.registries.names(name));
    const path = full.slice(namespace.length + 1);
    const similar = [...new Set(names)].filter((other) => isTypingError(path, other));
    return similar.length === 1 ? `${namespace}:${similar[0]}` : undefined;
  }

  /** Whether datapacks can add entries to the registry, in contrast to items or particles. */
  isExtensible(registry: string): boolean {
    return this.registries.isExtensible(registry);
  }

  /** Whether neither the game nor the datapack uses the namespace. */
  isExternal(id: string): boolean {
    const namespace = namespaceOf(id);
    return namespace !== 'minecraft' && !this.namespaces.has(namespace);
  }
}

/** Names a file as references do, e.g. `recipe example:sword`. */
export function referenceTo({ registry, id }: Pick<ResourceFile, 'registry' | 'id'>): string {
  return `${currentDirectoryName(registry)} ${id}`;
}

function namespaceOf(id: string): string {
  return /^[#!]?([^:]+):/.exec(id)?.[1] ?? 'minecraft';
}
