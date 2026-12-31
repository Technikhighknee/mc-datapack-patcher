import { type DataObject, type DataValue, isObject } from '#patch-api';

/** Applies a function to every value that a world generation int provider can return. */
export function mapIntProvider(
  provider: DataValue | undefined,
  map: (value: number) => number,
): DataValue | undefined {
  if (typeof provider === 'number') return map(provider);
  if (!isObject(provider)) return undefined;
  const mapped: DataObject = { ...provider };
  let isKnown = false;
  for (const field of ['value', 'min_inclusive', 'max_inclusive', 'min', 'max', 'mean']) {
    const value = provider[field];
    if (typeof value !== 'number') continue;
    mapped[field] = map(value);
    isKnown = true;
  }
  if (provider.source !== undefined) {
    const source = mapIntProvider(provider.source, map);
    if (source === undefined) return undefined;
    mapped.source = source;
  }
  if (Array.isArray(provider.distribution)) {
    const distribution = provider.distribution.map((entry) => {
      const data = isObject(entry) ? mapIntProvider(entry.data, map) : undefined;
      return isObject(entry) && data !== undefined ? { ...entry, data } : undefined;
    });
    if (distribution.includes(undefined)) return undefined;
    mapped.distribution = distribution as DataObject[];
    isKnown = true;
  }
  return isKnown ? mapped : undefined;
}

/** Returns the smallest and largest value, or undefined if the provider is unknown. */
export function rangeOfIntProvider(
  provider: DataValue | undefined,
): { min: number; max: number } | undefined {
  if (typeof provider === 'number') return { min: provider, max: provider };
  if (!isObject(provider)) return undefined;
  if (provider.value !== undefined) return rangeOfIntProvider(provider.value);
  if (Array.isArray(provider.distribution)) {
    const ranges = provider.distribution.map((entry) =>
      isObject(entry) ? rangeOfIntProvider(entry.data) : undefined,
    );
    return combineRanges(ranges);
  }
  const min = provider.min_inclusive ?? provider.min;
  const max = provider.max_inclusive ?? provider.max;
  if (typeof min !== 'number' || typeof max !== 'number') return undefined;
  const source = rangeOfIntProvider(provider.source);
  if (!source) return { min, max };
  const clamp = (value: number) => Math.min(Math.max(value, min), max);
  return { min: clamp(source.min), max: clamp(source.max) };
}

export function combineRanges(
  ranges: ({ min: number; max: number } | undefined)[],
): { min: number; max: number } | undefined {
  const known = ranges.filter((range) => range !== undefined);
  if (known.length === 0 || known.length < ranges.length) return undefined;
  return {
    min: Math.min(...known.map(({ min }) => min)),
    max: Math.max(...known.map(({ max }) => max)),
  };
}
