import { describe, expect, test } from 'vitest';
import { isTypingError } from '../../src/engine/migration/typing-errors.ts';
import { migrateFiles } from '../support/migrate-files.ts';

describe('typing errors', () => {
  test.each([
    ['obsidiann', 'obsidian'],
    ['chests/deset_pyramid', 'chests/desert_pyramid'],
    ['badland_miner_outpost', 'badlands_miner_outpost'],
    ['warped_forset', 'warped_forest'],
    ['shotgan_raycast', 'shotgun_raycast'],
  ])('%s means %s', (written, intended) => {
    expect(isTypingError(written, intended)).toBe(true);
  });

  test.each([
    ['level_1', 'level_2'],
    ['phase12345', 'phase12346'],
    ['bed', 'red'],
    ['grass', 'glass'],
    ['enderma', 'endermi'],
    ['skeleton_camp_basalt', 'skeleton_camp_waste'],
    ['same_name', 'same_name'],
  ])('%s does not mean %s', (written, other) => {
    expect(isTypingError(written, other)).toBe(false);
  });

  test('are corrected everywhere if only one name is similar', () => {
    const { text, messages } = migrateFiles('1.20.4', '1.20.5', {
      'data/a/functions/generator/start.mcfunction': 'say hi',
      'data/a/functions/x.mcfunction': [
        'function a:genrator/start',
        'function b:genrator/start',
        'setblock ~ ~ ~ obsidiann',
      ].join('\n'),
    });
    expect(text('data/a/functions/x.mcfunction')).toBe(
      [
        'function a:generator/start',
        'function b:genrator/start',
        'setblock ~ ~ ~ minecraft:obsidian',
      ].join('\n'),
    );
    expect(messages.filter((message) => message.includes('typing error'))).toHaveLength(2);
  });
});

test('predicates use the item if there is no tag with its name', () => {
  const path = 'data/a/predicates/x.json';
  const predicate = (tag: string) => ({
    condition: 'minecraft:match_tool',
    predicate: { tag },
  });
  const migrate = (tag: string) => migrateFiles('1.20.4', '1.20.5', { [path]: predicate(tag) });
  expect(migrate('minecraft:potion').json(path)).toMatchObject({
    predicate: { items: 'minecraft:potion' },
  });
  expect(migrate('minecraft:planks').json(path)).toMatchObject({
    predicate: { items: '#minecraft:planks' },
  });
});

test('item stacks that still use `item` get an `id`', () => {
  const path = 'data/a/advancements/x.json';
  const advancement = {
    display: { icon: { item: 'minecraft:stick' }, title: 'a', description: 'b' },
    criteria: { a: { trigger: 'minecraft:tick' } },
  };
  const { json, messages } = migrateFiles('1.20.6', '1.21', { [path]: advancement });
  expect(json('data/a/advancement/x.json')).toMatchObject({
    display: { icon: { id: 'minecraft:stick' } },
  });
  expect(messages).toEqual([expect.stringContaining('repaired: The item `minecraft:stick`')]);
});

describe('tags with text instead of booleans', () => {
  const path = 'data/a/tags/items/x.json';
  const tag = { replace: 'true', values: ['stone', { id: 'b:c', required: 'false' }] };

  test('keep the meaning that the original version gave them', () => {
    const migrate = (from: string, to: string) =>
      migrateFiles(from, to, { [path]: tag }).json(path);
    const values = ['stone', { id: 'b:c', required: false }];
    expect(migrate('1.17.1', '1.18')).toEqual({ replace: true, values });
    expect(migrate('1.20.4', '1.20.5')).toEqual({ values });
  });
});

test('numbers of older versions are converted', () => {
  const path = 'data/a/worldgen/placed_feature/x.json';
  const placed = (count: object) => ({
    feature: 'minecraft:ore_iron',
    placement: [{ type: 'minecraft:count', count: { type: 'minecraft:uniform', ...count } }],
  });
  const range = { min_inclusive: 1, max_inclusive: 3 };
  const { json } = migrateFiles('1.20.6', '1.21', { [path]: placed({ value: range }) });
  expect(json(path)).toEqual(placed(range));
});

test('data in files that cannot be read is reported', () => {
  const predicate = {
    condition: 'minecraft:entity_properties',
    entity: 'this',
    predicate: { nbt: '{HandItems:[{tag:{a:1}' },
  };
  const { messages } = migrateFiles('1.20.4', '1.20.5', { 'data/a/predicates/x.json': predicate });
  expect(messages).toEqual([expect.stringContaining('`predicate.nbt`: must be valid SNBT')]);
});

describe('text', () => {
  const migrate = (from: string, to: string, command: string) => {
    const path = 'data/a/functions/x.mcfunction';
    const { text, messages } = migrateFiles(from, to, { [path]: command });
    return { command: text(path), messages };
  };

  test('styles in quotes are corrected since they make the text invalid', () => {
    const { command, messages } = migrate(
      '1.20.4',
      '1.20.5',
      'tellraw @a {"text":"a","italic":"false","bold":"true"}',
    );
    expect(command).toBe('tellraw @a {"text":"a","italic":false,"bold":true}');
    expect(messages.filter((message) => message.includes('The text style'))).toHaveLength(2);
  });

  test('tests are not changed', () => {
    const test = 'execute if data storage a:b {text:{text:"a",italic:"false"}} run say hi';
    expect(migrate('1.20.4', '1.20.5', test)).toEqual({ command: test, messages: [] });
  });
});

describe('world data', () => {
  const structureSet = (placement: object) => ({
    structures: [{ structure: 'minecraft:village_plains', weight: 1 }],
    placement: { type: 'random_spread', salt: 1, separation: 2, spacing: 5, ...placement },
  });

  test('optional properties that the game ignored are removed', () => {
    const path = 'data/a/worldgen/structure_set/x.json';
    const { json, messages } = migrateFiles('1.20.4', '1.20.5', {
      [path]: structureSet({
        exclusion_zone: { other_set: ['minecraft:villages'], chunk_count: 10 },
        frequency: 0.5,
      }),
    });
    expect(json(path)).toEqual(structureSet({ frequency: 0.5 }));
    expect(messages.at(-1)).toContain('could not read `placement.exclusion_zone`');
  });

  test('optional properties with unknown particles are removed', () => {
    const path = 'data/a/worldgen/biome/x.json';
    const colors = { sky_color: 0, fog_color: 0, water_color: 0, water_fog_color: 0 };
    const particle = { probability: 0.1, options: { type: 'minecraft:spore' } };
    const { json, messages } = migrateFiles('1.20.4', '1.20.5', {
      [path]: {
        has_precipitation: true,
        temperature: 1,
        downfall: 1,
        effects: { ...colors, particle },
        spawners: {},
        spawn_costs: {},
        carvers: {},
        features: [],
      },
    });
    expect(json(path).effects).toEqual(colors);
    expect(messages.join()).toContain('the particle type `minecraft:spore` does not exist');
  });

  test('required properties stay', () => {
    const path = 'data/a/worldgen/structure_set/x.json';
    const { json } = migrateFiles('1.20.4', '1.20.5', { [path]: structureSet({ spacing: 'x' }) });
    expect(json(path)).toEqual(structureSet({ spacing: 'x' }));
  });

  test('unknown blocks become air as before', () => {
    const path = 'data/a/worldgen/configured_feature/x.json';
    const state = (name: string) => ({
      type: 'minecraft:simple_block',
      config: { to_place: { type: 'minecraft:simple_state_provider', state: { Name: name } } },
    });
    const { json } = migrateFiles('1.20.4', '1.20.5', { [path]: state('mod:stone') });
    expect(json(path)).toEqual(state('minecraft:air'));
  });
});

test('conditions can still ask for places of other datapacks', () => {
  const path = 'data/a/predicates/x.json';
  const { json, messages } = migrateFiles('1.20.4', '1.20.5', {
    [path]: { condition: 'location_check', predicate: { biome: 'other:forest' } },
  });
  const tag: string = json(path).predicate.biomes;
  expect(tag).toMatch(/^#datapack_patcher:other_forest_/);
  const name = tag.split(':')[1];
  expect(json(`data/datapack_patcher/tags/worldgen/biome/${name}.json`)).toEqual({
    values: [{ id: 'other:forest', required: false }],
  });
  expect(messages.at(-1)).toContain('unless another datapack contains it');
});

test('surface rules can still ask for missing biomes', () => {
  const path = 'data/a/worldgen/noise_settings/x.json';
  const rule = {
    type: 'condition',
    if_true: { type: 'biome', biome_is: ['minecraft:desert', 'other:forest'] },
    then_run: { type: 'block', result_state: { Name: 'minecraft:stone' } },
  };
  const { json, messages } = migrateFiles('26.1.2', '26.2', { [path]: { surface_rule: rule } });
  const tag: string = json(path).surface_rule.if_true.biome_is;
  expect(json(`data/datapack_patcher/tags/worldgen/biome/${tag.split(':')[1]}.json`)).toEqual({
    values: [
      { id: 'minecraft:desert', required: false },
      { id: 'other:forest', required: false },
    ],
  });
  expect(messages.join()).toContain('do not exist: `other:forest`');
});
