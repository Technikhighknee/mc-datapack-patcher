import { expect, test } from 'vitest';
import { loadPatches } from '../../scripts/lib/load-patches.ts';
import { migrateDatapack } from '../../src/engine/index.ts';

const patches = await loadPatches();

function migrate(from: string, to: string, packFormat: number, files: Record<string, unknown>) {
  const pack = { 'pack.mcmeta': { pack: { pack_format: packFormat, description: '' } }, ...files };
  const result = migrateDatapack({
    files: new Map(
      Object.entries(pack).map(([path, value]) => [
        path,
        new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value)),
      ]),
    ),
    from,
    to,
    patches,
  });
  return {
    messages: result.report.steps.flatMap((step) => step.diagnostics.map(({ message }) => message)),
    valuesOf(path: string): unknown {
      const content = result.files?.get(path);
      return content && JSON.parse(new TextDecoder().decode(content)).values;
    },
  };
}

test('a datapack defines a vanilla tag that it uses after its removal', () => {
  const { messages, valuesOf } = migrate('1.20.6', '1.21', 41, {
    'data/a/functions/x.mcfunction': 'clear @s #minecraft:music_discs',
  });
  expect(valuesOf('data/minecraft/tags/item/music_discs.json')).toContain(
    '#minecraft:creeper_drop_music_discs',
  );
  expect(messages).toEqual([]);
});

test('removed tags that contain each other are resolved', () => {
  const { valuesOf } = migrate('1.21.3', '1.21.4', 57, {
    'data/a/function/x.mcfunction': 'clear @s #flowers',
  });
  const values = valuesOf('data/minecraft/tags/item/flowers.json');
  expect(values).toContain('minecraft:sunflower');
  expect(values).not.toContain('#minecraft:tall_flowers');
  expect(valuesOf('data/minecraft/tags/item/tall_flowers.json')).toBeUndefined();
});

test('a tag of the datapack keeps the entries that the game provided', () => {
  const { valuesOf } = migrate('1.20.6', '1.21', 41, {
    'data/a/functions/x.mcfunction': 'clear @s #minecraft:music_discs',
    'data/minecraft/tags/items/music_discs.json': { values: ['minecraft:stick'] },
  });
  const values = valuesOf('data/minecraft/tags/item/music_discs.json');
  expect(values).toContain('minecraft:music_disc_5');
  expect(values).toContain('minecraft:stick');
});

test('tags with a successor or without a use are not defined', () => {
  const { valuesOf } = migrate('1.21.4', '1.21.5', 61, {
    'data/a/function/x.mcfunction': 'execute if block ~ ~ ~ #dead_bush_may_place_on run say tools',
  });
  expect(valuesOf('data/minecraft/tags/block/dead_bush_may_place_on.json')).toBeUndefined();
});
