import type { ParsedArgument, ParsedCommand } from '../../formats/grammar/command-grammar.ts';
import type { DataPlace, DataSchema } from '../../minecraft/schema/data-schema.ts';
import { parseDataPath } from './data-path.ts';

/** The keys that lead to data. All items of a list count as the same, so an index is `0`. */
export type PlainPath = readonly (string | 0)[];

/** Data in a command storage, or data whose meaning the game defines. */
export type Location =
  { storage: string; path: PlainPath } | { places: readonly DataPlace[]; path: PlainPath };

/** Limits chains of copies from storage to storage. */
const MAX_ROUNDS = 8;

/**
 * The game does not define what command storages contain, but datapacks copy data of entities,
 * blocks and items into them and back. Following these copies tells what a storage contains.
 */
export class StorageFlow {
  private readonly schema: DataSchema;
  private readonly copies: { target: Location; source: Location }[] = [];
  private isSettled = false;
  private readonly known = new Map<string, Map<string, DataPlace>>();

  constructor(schema: DataSchema) {
    this.schema = schema;
  }

  /** Has no effect after the copies were combined. */
  addCopy(target: Location, source: Location): void {
    if (this.isSettled) return;
    if ('storage' in target || 'storage' in source) this.copies.push({ target, source });
  }

  /** Combines all copies. Call it after the last copy was added. */
  settle(): void {
    this.isSettled = true;
    for (let round = 0; round < MAX_ROUNDS; round++) {
      let hasNews = false;
      for (const { target, source } of this.copies) {
        hasNews = this.learn(target, this.resolve(source)) || hasNews;
        // What is copied into an entity must have been data of an entity before.
        hasNews = this.learn(source, this.resolve(target)) || hasNews;
      }
      if (!hasNews) return;
    }
  }

  private readonly answers = new Map<string, readonly DataPlace[]>();

  /** What a path in a storage can contain. Empty if nothing is known about it. */
  placesAt(storage: string, path: PlainPath): readonly DataPlace[] {
    const key = keyOf(storage, path);
    const places = this.answers.get(key) ?? this.findPlaces(storage, path);
    this.answers.set(key, places);
    return places;
  }

  private findPlaces(storage: string, path: PlainPath): readonly DataPlace[] {
    let places = this.factsAt(storage, []);
    path.forEach((step, index) => {
      const followed = places.length > 0 ? this.schema.follow(places, step).places : [];
      places = [...followed, ...this.factsAt(storage, path.slice(0, index + 1))];
    });
    return places;
  }

  /** Whether something is known about data inside of a path. */
  hasFactsBelow(storage: string, path: PlainPath): boolean {
    const prefix = keyOf(storage, path).slice(0, -1);
    return [...this.known.keys()].some((key) => key.startsWith(prefix));
  }

  private resolve(location: Location): readonly DataPlace[] {
    if ('storage' in location) return this.placesAt(location.storage, location.path);
    return location.path.reduce<readonly DataPlace[]>(
      (places, step) => this.schema.follow(places, step).places,
      location.places,
    );
  }

  private learn(location: Location, places: readonly DataPlace[]): boolean {
    if (!('storage' in location) || places.length === 0) return false;
    const key = keyOf(location.storage, location.path);
    const facts = this.known.get(key) ?? new Map<string, DataPlace>();
    const before = facts.size;
    for (const place of places) facts.set(JSON.stringify(place.type), place);
    this.known.set(key, facts);
    if (facts.size > before) this.answers.clear();
    return facts.size > before;
  }

  private factsAt(storage: string, path: PlainPath): readonly DataPlace[] {
    return [...(this.known.get(keyOf(storage, path))?.values() ?? [])];
  }
}

function keyOf(storage: string, path: PlainPath): string {
  const id = storage.includes(':') ? storage : `minecraft:${storage}`;
  return JSON.stringify([id, ...path]);
}

/** Reads `data modify <target> set from <source>`. Returns undefined for other commands. */
export function readCopy(
  command: ParsedCommand,
  textOf: (argument: ParsedArgument | undefined) => string,
  placeOf: (kind: string, id: string) => DataPlace | undefined,
): { target: Location; source: Location } | undefined {
  if (command[0]?.name !== 'data' || command[1]?.name !== 'modify') return undefined;
  const from = command.findIndex(({ parser, name }) => !parser && name === 'from');
  if (from < 0) return undefined;
  const read = (start: number): Location | undefined => {
    const [kind, id, path] = command.slice(start, start + 3);
    const steps = path?.parser === 'minecraft:nbt_path' ? toPlainPath(textOf(path)) : [];
    if (!kind || !steps) return undefined;
    if (kind.name === 'storage') return { storage: textOf(id), path: steps };
    const place = placeOf(kind.name, textOf(id));
    return place && { places: [place], path: steps };
  };
  const target = read(2);
  const source = read(from + 1);
  if (!target || !source) return undefined;
  const isItem = /^(?:append|prepend|insert)$/.test(command[5]?.name ?? '');
  return { target: isItem ? { ...target, path: [...target.path, 0] } : target, source };
}

export function toPlainPath(path: string): PlainPath | undefined {
  return parseDataPath(path)?.flatMap(
    (step): PlainPath => (step.kind === 'key' ? [step.key] : step.kind === 'index' ? [0] : []),
  );
}
