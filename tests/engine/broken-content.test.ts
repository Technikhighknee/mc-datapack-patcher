import { expect, test } from 'vitest';
import { migrateFiles as migrate } from '../support/migrate-files.ts';

const table = (entry: object) => ({ pools: [{ rolls: 1, entries: [entry] }] });
const STONE = { type: 'minecraft:item', name: 'minecraft:stone' };
const UNKNOWN = { type: 'minecraft:item', name: 'minecraft:imaginary' };

test('missing entries of tags become optional', () => {
  const { json, messages } = migrate('1.20.4', '1.20.5', {
    'data/a/tags/blocks/x.json': { values: ['stone', '#a:nothing'] },
  });
  expect(json('data/a/tags/blocks/x.json').values).toEqual([
    'stone',
    { id: '#a:nothing', required: false },
  ]);
  expect(messages[0]).toMatch(/^repaired: Minecraft 1\.20\.4 did not load this tag/);
});

test('files that are missing in functions are defined without any effect', () => {
  const commands = [
    'execute unless predicate a:missing run say hi',
    'loot give @s loot a:unknown',
    'loot give @s loot a:stone',
    'item modify entity @s weapon a:missing',
    'execute if predicate other:file run say hi',
  ].join('\n');
  const { text, json, messages } = migrate('1.20.4', '1.20.5', {
    'data/a/loot_tables/unknown.json': table(UNKNOWN),
    'data/a/loot_tables/stone.json': table(STONE),
    'data/a/functions/x.mcfunction': commands,
  });
  expect(text('data/a/functions/x.mcfunction')).toBe(commands);
  expect(json('data/a/predicates/missing.json').chance).toBe(0);
  expect(json('data/a/item_modifiers/missing.json').count).toBe(0);
  expect(json('data/a/loot_tables/unknown.json')).toEqual({ pools: [] });
  expect(text('data/a/loot_tables/unknown.json.disabled')).toContain('imaginary');
  expect(json('data/a/loot_tables/stone.json').pools).toHaveLength(1);
  expect(json('data/other/predicates/file.json').chance).toBe(0);
  expect(messages.at(-1)).toContain('If you use the datapack that contains it, delete this file');
});

test('missing tags are defined without entries', () => {
  const { json } = migrate('1.21.1', '1.21.2', {
    'data/a/function/x.mcfunction': 'execute if block ~ ~ ~ #other:stones run say hi',
  });
  expect(json('data/other/tags/block/stones.json')).toEqual({ values: [] });
});

test('files that never loaded are disabled before they prevent the world from loading', () => {
  const { text, json, messages } = migrate('26.2', '26.3', {
    'data/a/loot_table/unknown.json': table(UNKNOWN),
    'data/a/loot_table/outer.json': table({ type: 'minecraft:loot_table', value: 'a:unknown' }),
    'data/a/loot_table/recursive.json': table({
      type: 'minecraft:loot_table',
      value: 'a:recursive',
    }),
    'data/minecraft/loot_table/entities/cow.json': table(UNKNOWN),
    'data/minecraft/recipe/bread.json': {},
    'data/a/advancement/x.json': {
      criteria: {
        bread: { trigger: 'recipe_unlocked', conditions: { recipe: 'minecraft:bread' } },
        cake: { trigger: 'recipe_unlocked', conditions: { recipe: 'minecraft:cake' } },
      },
    },
  });
  expect(json('data/a/loot_table/unknown.json')).toEqual({ pools: [] });
  expect(json('data/a/loot_table/outer.json').pools[0].entries[0].value).toBe('a:unknown');
  expect(text('data/a/loot_table/unknown.json.disabled')).toContain('imaginary');
  expect(json('data/a/loot_table/recursive.json').pools[0].entries[0].value).toBe(
    'datapack_patcher:nothing',
  );
  // The file of the game must not become active instead.
  expect(json('data/minecraft/loot_table/entities/cow.json')).toEqual({ pools: [] });
  expect(json('pack.mcmeta').filter.block).toEqual([
    { namespace: '^minecraft$', path: '^recipe/bread\\.json$' },
    { namespace: '^minecraft$', path: '^advancement/recipes/[^/]+/bread\\.json$' },
  ]);
  const { criteria } = json('data/a/advancement/x.json');
  expect(criteria.bread).toEqual({ trigger: 'minecraft:impossible' });
  expect(criteria.cake.conditions).toEqual({ recipes: 'minecraft:cake' });
  const others = messages.filter((message) => !message.startsWith('repaired'));
  expect(others.every((message) => message.includes('already has problems'))).toBe(true);
});

test('files of the game that refer to hidden ones do not prevent the world from loading', () => {
  const { json, messages, text } = migrate('26.2', '26.3', {
    'pack.mcmeta': {
      pack: { description: '', min_format: [107, 1], max_format: [107, 1] },
      filter: {
        block: [
          { namespace: 'minecraft', path: 'recipe/(bread|cake)\\.json' },
          { namespace: 'minecraft', path: 'loot_table/gameplay/fishing/(fish|junk)' },
          { namespace: 'other', path: 'loot_table/.*' },
        ],
      },
    },
    'data/minecraft/recipe/cake.json': {
      type: 'minecraft:crafting_shapeless',
      ingredients: ['minecraft:stone'],
      result: { id: 'minecraft:cake' },
    },
    'data/minecraft/loot_table/gameplay/fishing/junk.json': table(STONE),
  });
  expect(json('pack.mcmeta').filter.block.at(-1)).toEqual({
    namespace: '^minecraft$',
    path: '^advancement/recipes/(?:food/bread)\\.json$',
  });
  expect(json('data/minecraft/loot_table/gameplay/fishing/fish.json')).toEqual({ pools: [] });
  expect(text('data/minecraft/loot_table/gameplay/fishing/junk.json')).toContain('stone');
  expect(messages.filter((message) => message.startsWith('repaired'))).toHaveLength(2);
});
