import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { currentDirectoryName, directoryNames } from '../../src/minecraft/registries.ts';
import {
  type IdsByRange,
  parseRanges,
  type RegistryData,
  type RemovedTags,
} from '../../src/minecraft/registry-data.ts';
import { compareVersions } from '../../src/minecraft/versions.ts';
import { legacyDirectories } from './legacy-directories.ts';

/** What one version contains, read from the output of the official data generator. */
export interface VersionRegistries {
  directories: string[];
  entries: Record<string, string[]>;
  files: Record<string, string[]>;
}

/** Output that describes the game but is not part of the vanilla datapack. */
const OTHER_OUTPUT = new Set(['components', 'datapacks']);

export function readRegistries(version: string, output: string): VersionRegistries {
  const readReport = (name: string) => {
    const path = join(output, 'reports', name);
    return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined;
  };
  const entries: Record<string, string[]> = {};
  const registries = readReport('registries.json') as
    | Record<string, { entries: Record<string, unknown> }>
    | undefined;
  for (const [name, registry] of Object.entries(registries ?? {})) {
    entries[withoutNamespace(name)] = Object.keys(registry.entries).map(withoutNamespace);
  }
  if (!registries) {
    // Minecraft 1.13 only lists blocks and items.
    entries.block = Object.keys(readReport('blocks.json')).map(withoutNamespace);
    entries.item = Object.keys(readReport('items.json')).map(withoutNamespace);
  }

  const files: Record<string, string[]> = {};
  for (const root of [join(output, 'data', 'minecraft'), join(output, 'reports', 'minecraft')]) {
    if (!existsSync(root)) continue;
    for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const path = relative(root, join(entry.parentPath, entry.name)).split(sep).join('/');
      const [directory, id] = splitPath(path.replace(/\.json$/, ''));
      if (OTHER_OUTPUT.has(directory)) continue;
      const name = currentDirectoryName(directory);
      files[name] = [...(files[name] ?? []), id];
    }
  }

  const layout = readReport('datapack.json');
  return {
    directories: layout
      ? currentDirectories(layout)
      : legacyDirectories(version, Object.keys(entries)),
    entries,
    files,
  };
}

/** The vanilla tags of a known version that do not exist in the next one. */
export function findRemovedTags(
  registries: RegistryData,
  previous: string,
  next: VersionRegistries,
): Record<string, string[]> {
  const index = registries.versions.indexOf(previous);
  const isActive = (ranges: string) =>
    parseRanges(ranges).some(([first, last]) => first <= index && index <= last);
  const removed = Object.entries(registries.files)
    .filter(([directory]) => directory.startsWith('tags/'))
    .map(([directory, ids]): [string, string[]] => {
      const remaining = new Set(next.files[directory]);
      const before = Object.entries(ids).flatMap(([ranges, names]) =>
        isActive(ranges) ? names : [],
      );
      return [directory, before.filter((name) => !remaining.has(name)).sort()];
    });
  return Object.fromEntries(removed.filter(([, names]) => names.length > 0));
}

/** Reads the entries of tags from the output of the data generator for the version that has them. */
export function readTags(output: string, tags: Record<string, string[]>): RemovedTags {
  const root = join(output, 'data', 'minecraft');
  const readEntries = (directory: string, name: string) => {
    const path = directoryNames(directory)
      .map((candidate) => join(root, candidate, `${name}.json`))
      .find(existsSync);
    if (!path) throw new Error(`The tag ${name} in ${directory} is missing.`);
    const { values } = JSON.parse(readFileSync(path, 'utf8')) as {
      values: (string | { id: string })[];
    };
    return values.map((entry) => (typeof entry === 'string' ? entry : entry.id));
  };
  return Object.fromEntries(
    Object.entries(tags).map(([directory, names]) => [
      directory,
      Object.fromEntries(names.map((name) => [name, readEntries(directory, name)])),
    ]),
  );
}

/** `tags` and `worldgen` group other directories. */
function splitPath(path: string): [directory: string, id: string] {
  const segments = path.split('/');
  let length = 1;
  while (['tags', 'worldgen'].includes(segments[length - 1]!)) length++;
  return [segments.slice(0, length).join('/'), segments.slice(length).join('/')];
}

interface PackLayout {
  registries: Record<string, { elements: boolean; tags: boolean }>;
  others: Record<string, { elements: boolean; tags: boolean }>;
}

function currentDirectories({ registries, others }: PackLayout): string[] {
  return Object.entries({ ...registries, ...others }).flatMap(([name, { elements, tags }]) => {
    const directory = withoutNamespace(name);
    return [...(elements ? [directory] : []), ...(tags ? [`tags/${directory}`] : [])];
  });
}

/** Adds further versions. All ids with the same versions are stored together. */
export function addRegistries(
  existing: RegistryData,
  added: ReadonlyMap<string, VersionRegistries>,
): RegistryData {
  const versions = [...new Set([...existing.versions, ...added.keys()])].sort(compareVersions);
  const merge = (
    source: IdsByRange | undefined,
    select: (version: VersionRegistries) => string[] | undefined,
  ): IdsByRange => {
    const positions = new Map<string, Set<number>>();
    const add = (id: string, version: string) => {
      const ids = positions.get(id) ?? new Set();
      positions.set(id, ids.add(versions.indexOf(version)));
    };
    for (const [ranges, ids] of Object.entries(source ?? {})) {
      const active = existing.versions.filter((_, index) =>
        parseRanges(ranges).some(([first, last]) => first <= index && index <= last),
      );
      for (const id of ids) for (const version of active) add(id, version);
    }
    for (const [version, content] of added) {
      for (const id of select(content) ?? []) add(id, version);
    }
    const result: IdsByRange = {};
    for (const id of [...positions.keys()].sort()) {
      const ranges = renderRanges([...positions.get(id)!], versions.length - 1);
      result[ranges] = [...(result[ranges] ?? []), id];
    }
    return result;
  };
  const mergeAll = (key: 'entries' | 'files') => {
    const names = [existing[key], ...[...added.values()].map((content) => content[key])].flatMap(
      (group) => Object.keys(group),
    );
    return Object.fromEntries(
      [...new Set(names)]
        .sort()
        .map((name) => [name, merge(existing[key][name], (content) => content[key][name])]),
    );
  };
  return {
    versions,
    directories: merge(existing.directories, ({ directories }) => directories),
    entries: mergeAll('entries'),
    files: mergeAll('files'),
    removedTags: existing.removedTags,
  };
}

/** The last version is left out, so that data does not change for entries that continue to exist. */
function renderRanges(positions: number[], latest: number): string {
  const sorted = positions.toSorted((left, right) => left - right);
  const ranges: string[] = [];
  let first = sorted[0]!;
  for (const [index, position] of sorted.entries()) {
    const next = sorted[index + 1];
    if (next === position + 1) continue;
    ranges.push(`${first}-${position === latest ? '' : position}`);
    first = next!;
  }
  return ranges.join(',');
}

/** One group of ids per line, so that changes remain readable. */
export function renderRegistries(data: RegistryData): string {
  const { versions, directories, entries, files, removedTags } = data;
  const renderIds = (ids: IdsByRange) =>
    `{\n${Object.entries(ids)
      .map(([ranges, names]) => `${JSON.stringify(ranges)}:${JSON.stringify(names)}`)
      .join(',\n')}}`;
  const renderGroups = (groups: Record<string, IdsByRange>) =>
    `{\n${Object.entries(groups)
      .map(([name, ids]) => `${JSON.stringify(name)}:${renderIds(ids)}`)
      .join(',\n')}}`;
  const renderedTags = Object.entries(removedTags)
    .sort(([left], [right]) => compareVersions(left, right))
    .map(([version, tags]) => `${JSON.stringify(version)}:${JSON.stringify(tags)}`)
    .join(',\n');
  return `{"versions":${JSON.stringify(versions)},\n"directories":${renderIds(directories)},\n"entries":${renderGroups(entries)},\n"files":${renderGroups(files)},\n"removedTags":{\n${renderedTags}}}\n`;
}

function withoutNamespace(id: string): string {
  return id.replace(/^minecraft:/, '');
}
