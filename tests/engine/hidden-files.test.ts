import { expect, test } from 'vitest';
import { migrateFiles } from '../support/migrate-files.ts';

test('disables the files that a disabled file of an overlay replaced', () => {
  const recipe = (result: unknown) => ({
    type: 'minecraft:crafting_shapeless',
    ingredients: ['minecraft:stick'],
    result,
  });
  const { text } = migrateFiles('26.2', '26.3', {
    'pack.mcmeta': {
      pack: { min_format: [107, 1], max_format: [107, 1], description: '' },
      overlays: { entries: [{ directory: 'new', min_format: [107, 1], max_format: [107, 1] }] },
    },
    'data/a/recipe/x.json': recipe({ item: 'minecraft:stone' }),
    'new/data/a/recipe/x.json': recipe(null),
  });
  expect(text('data/a/recipe/x.json')).toBeUndefined();
  expect(text('new/data/a/recipe/x.json')).toBeUndefined();
  expect(text('data/a/recipe/x.json.disabled')).toBeDefined();
});

test('ignores files that the game does not read', () => {
  const { messages } = migrateFiles('1.20.4', '1.21.1', {
    'data/a/tags/blocks/!broken name.json': '{"values": ["a", ,]}',
    'data/a/functions/notes.txt': 'effect give @a minecraft:jump_boost 1 200',
  });
  expect(messages).toEqual([]);
});
