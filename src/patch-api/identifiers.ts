import { registriesOf } from '../minecraft/official-registries.ts';

/** Adds the implicit `minecraft` namespace: `stick` becomes `minecraft:stick`. */
export function withNamespace(id: string): string {
  return id.includes(':') ? id : `minecraft:${id}`;
}

export function withoutDefaultNamespace(id: string): string {
  return id.replace(/^minecraft:/, '');
}

export function isSameId(left: unknown, right: string): boolean {
  return typeof left === 'string' && withNamespace(left) === withNamespace(right);
}

/** Creates a lookup that accepts identifiers with or without namespace and keeps their style. */
export function createIdMapper(ids: Record<string, string>): (id: string) => string | undefined {
  const byFullId = new Map(
    Object.entries(ids).map(([from, to]) => [withNamespace(from), withNamespace(to)]),
  );
  return (id) => {
    const renamed = byFullId.get(withNamespace(id));
    return id.includes(':') ? renamed : renamed && withoutDefaultNamespace(renamed);
  };
}

/** Whether a registry of the game has an entry in a version. Also true if nobody knows. */
export function isKnownId(registry: string, id: string, version: string): boolean {
  return registriesOf(version)?.has(registry, id) ?? true;
}
