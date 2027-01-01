import { describe, expect, test } from 'vitest';
import { repairArchive } from '../../src/engine/repair-archive.ts';

const METADATA = '{"pack":{"pack_format":48,"description":"A"}}';

function repair(files: Record<string, string>) {
  const { files: repaired, repairs } = repairArchive(
    new Map(Object.entries(files).map(([path, text]) => [path, new TextEncoder().encode(text)])),
  );
  return {
    repairs,
    files: Object.fromEntries(
      [...repaired].map(([path, content]) => [path, new TextDecoder().decode(content)]),
    ),
  };
}

test('correct datapacks stay as they are', () => {
  const files = { 'pack.mcmeta': METADATA, 'data/a/function/x.mcfunction': 'say hi' };
  expect(repair(files)).toEqual({ files, repairs: [] });
});

describe('datapacks inside of folders', () => {
  test('the folder is removed', () => {
    const { files, repairs } = repair({
      'My Pack/v1/pack.mcmeta': METADATA,
      'My Pack/v1/data/a/function/x.mcfunction': 'say hi',
      '__MACOSX/My Pack/v1/pack.mcmeta': 'x',
      'readme.txt': 'x',
    });
    expect(files).toEqual({ 'pack.mcmeta': METADATA, 'data/a/function/x.mcfunction': 'say hi' });
    expect(repairs).toEqual([expect.stringContaining('the 2 files outside of that folder')]);
  });

  test('resource packs are not mistaken for datapacks', () => {
    const { files } = repair({
      'resources/pack.mcmeta': METADATA,
      'resources/assets/a/lang/en_us.json': '{}',
      'data pack/pack.mcmeta': METADATA,
      'data pack/data/a/function/x.mcfunction': 'say hi',
    });
    expect(Object.keys(files)).toEqual(['pack.mcmeta', 'data/a/function/x.mcfunction']);
  });

  test('ambiguous archives are explained', () => {
    expect(() => repair({ 'readme.txt': 'x' })).toThrow(/not a datapack/);
    expect(() => repair({ 'a/pack.mcmeta': METADATA, 'a/assets/x': 'x' })).toThrow(/no folder/);
    expect(() =>
      repair({
        'a/pack.mcmeta': METADATA,
        'a/data/x': 'x',
        'b/pack.mcmeta': METADATA,
        'b/data/x': 'x',
      }),
    ).toThrow(/several datapacks: "a", "b"/);
  });
});

describe('metadata that is not valid JSON', () => {
  test('is written again', () => {
    const { files, repairs } = repair({
      'pack.mcmeta':
        '{"pack":{"pack_format":81,"supported_formats":{"min_inclusive":72\n"description":"A \\"b\\""}}',
    });
    expect(JSON.parse(files['pack.mcmeta']!)).toEqual({
      pack: { pack_format: 81, description: 'A "b"' },
    });
    expect(repairs).toHaveLength(1);
  });

  test.each(['{"pack":{}', '{"pack":{"pack_format":81},"overlays":{'])(
    'is left alone if information would be lost: %s',
    (text) => {
      expect(repair({ 'pack.mcmeta': text }).files['pack.mcmeta']).toBe(text);
    },
  );
});
