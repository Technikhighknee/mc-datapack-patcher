import { describe, expect, test } from 'vitest';
import {
  includesFormat,
  parsePackMetadata,
  readPackMetadata,
  retargetMetadata,
} from '../../src/engine/pack-metadata.ts';
import type { DataObject } from '../../src/formats/data.ts';
import { createPack } from '../helpers.ts';

const pack = (properties: DataObject): DataObject => ({
  pack: { description: 'x', ...properties },
});

describe('reading', () => {
  test.each<[DataObject, number, boolean]>([
    [{ pack_format: 48 }, 48, true],
    [{ pack_format: 48 }, 47, false],
    [{ pack_format: 48, supported_formats: [41, 48] }, 41, true],
    [{ pack_format: 48, supported_formats: { min_inclusive: 41, max_inclusive: 48 } }, 49, false],
    [{ min_format: 88, max_format: [94, 1] }, 94, true],
    [{ min_format: [88, 1], max_format: 88 }, 88, false],
  ])('%j includes format %i: %s', (properties, format, expected) => {
    expect(includesFormat(parsePackMetadata(pack(properties)).range, format)).toBe(expected);
  });

  test('explains missing, nested and malformed metadata', () => {
    expect(() => readPackMetadata(new Map())).toThrow(/not a datapack/);
    const nested = new Map(
      [...createPack({})].map(([path, content]) => [`Folder/${path}`, content]),
    );
    expect(() => readPackMetadata(nested)).toThrow(/inside the folder "Folder"/);
    expect(() => readPackMetadata(createPack({ 'pack.mcmeta': '{' }))).toThrow(/not valid JSON/);
    expect(() => readPackMetadata(createPack({ 'pack.mcmeta': {} }))).toThrow(/no "pack" section/);
    expect(() => readPackMetadata(createPack({ 'pack.mcmeta': { pack: {} } }))).toThrow(
      /does not declare a pack format/,
    );
  });
});

describe('retargeting', () => {
  test('replaces the supported range with the new format', () => {
    const metadata = pack({ pack_format: 41, supported_formats: [41, 45] });
    retargetMetadata(metadata, 41, 48);
    expect(metadata).toEqual(pack({ pack_format: 48 }));
  });

  test('uses minimum and maximum formats from format 82 on', () => {
    const metadata = pack({ pack_format: 81 });
    retargetMetadata(metadata, 81, [88, 0]);
    expect(metadata).toEqual(pack({ min_format: [88, 0], max_format: [88, 0] }));
  });

  test('updates only overlays that are active for the source version', () => {
    const metadata = {
      ...pack({ pack_format: 41 }),
      overlays: {
        entries: [
          { directory: 'active', formats: [40, 45] },
          { directory: 'inactive', formats: 57 },
        ],
      },
    };
    retargetMetadata(metadata, 41, 48);
    expect(metadata.overlays.entries).toEqual([
      { directory: 'active', formats: 48 },
      { directory: 'inactive', formats: 57 },
    ]);
  });
});
