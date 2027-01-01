import { describe, expect, test } from 'vitest';
import { migrateFiles } from '../support/migrate-files.ts';

const chest = (value: string) => ({
  type: 'minecraft:chest',
  pools: [{ rolls: 1, entries: [{ type: 'minecraft:loot_table', value }] }],
});
const ore = (modifier: object) => ({
  type: 'minecraft:block',
  pools: [{ rolls: 1, entries: [{ type: 'minecraft:item', name: 'minecraft:coal', modifier }] }],
});

/** Minecraft 26.3 warns about these loot tables, so they cannot be fixtures. */
describe('loot of mobs and blocks in chests', () => {
  test('asks for the tool first', () => {
    const modifier = { type: 'minecraft:copy_name', source: 'block_entity' };
    const { json } = migrateFiles('26.3', '26.4', {
      'data/a/loot_table/chest.json': chest('a:ore'),
      'data/a/loot_table/ore.json': ore(modifier),
    });
    expect(json('data/a/loot_table/chest.json')).toEqual(chest('a:ore'));
    expect(json('data/a/loot_table/ore.json')).toEqual(
      ore({ ...modifier, condition: { type: 'minecraft:match_tool', predicate: {} } }),
    );
  });

  test('loot of vanilla mobs makes the type generic', () => {
    const { json, messages } = migrateFiles('26.3', '26.4', {
      'data/a/loot_table/chest.json': chest('minecraft:entities/cow'),
    });
    expect(json('data/a/loot_table/chest.json').type).toBe('minecraft:generic');
    expect(messages.join()).toContain('The loot stays the same');
  });

  test('tables that are only used by blocks stay unchanged', () => {
    const table = ore({ type: 'minecraft:copy_name', source: 'block_entity' });
    const { json } = migrateFiles('26.3', '26.4', { 'data/a/loot_table/ore.json': table });
    expect(json('data/a/loot_table/ore.json')).toEqual(table);
  });
});
