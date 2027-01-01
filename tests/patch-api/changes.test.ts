import { describe, expect, test } from 'vitest';
import { migrateDatapack, PatchCollection } from '../../src/engine/index.ts';
import {
  applyChanges,
  type Change,
  component,
  entity,
  reference,
  type,
} from '../../src/patch-api/index.ts';
import { createPack, testPatch, textOf } from '../helpers.ts';

/** Applies one change between two real versions, whose official data decides what is what. */
function migrate(
  change: Omit<Change, 'title'>,
  files: Record<string, unknown>,
  [from, to] = ['1.21.5', '1.21.6'],
) {
  const patch = testPatch(1, 2, applyChanges([{ title: 'Test', ...change }]));
  const result = migrateDatapack({
    files: createPack(files),
    from: from!,
    to: to!,
    patches: PatchCollection.fromDirectories({ [`${from}-to-${to}`]: patch }),
  });
  const messages = result.report.steps[0]!.diagnostics.filter(
    ({ message }) => !message.includes('probably'),
  );
  return { text: (path: string) => textOf(result.files, path), messages };
}

function migrateCommand(change: Omit<Change, 'title'>, command: string, versions?: string[]) {
  const path = 'data/a/function/x.mcfunction';
  const { text, messages } = migrate(change, { [path]: command }, versions as [string, string]);
  return { command: text(path), messages: messages.map(({ message }) => message) };
}

describe('properties of an entity', () => {
  const change = { at: entity('area_effect_cloud'), rename: { Particle: 'custom_particle' } };

  test.each([
    ['summon area_effect_cloud ~ ~ ~ {Particle:{type:"flame"}}', 'a summoned entity'],
    ['summon pig ~ ~ ~ {Passengers:[{id:"area_effect_cloud",Particle:{}}]}', 'a passenger'],
    ['data merge entity @s {Particle:{type:"flame"}}', 'an unknown entity'],
    ['data get entity @s Particle.type', 'a path'],
    ['data get entity @s "Particle".type', 'a quoted path'],
    ['data get entity @s Passengers[0].Particle', 'a path to a passenger'],
    ['data get entity @s Passengers[{Particle:{}}].Tags', 'a filter in a path'],
    ['data get entity @s {Particle:{}}', 'a filter of the whole entity'],
    ['execute as @e[nbt=!{Particle:{}}] run say hi', 'a selector'],
    ['tellraw @a {"nbt":"Particle","entity":"@s"}', 'a path in a text component'],
    ['tellraw @a {"selector":"@e[nbt={Particle:{}}]"}', 'a selector in a text component'],
    [
      'give @s stick[custom_name={text:"x",click_event:{action:"run_command",command:"data get entity @s Particle"}}]',
      'a command in a text component',
    ],
    ['give @s bat_spawn_egg[entity_data={id:"area_effect_cloud",Particle:{}}]', 'a spawn egg'],
  ])('%s', (command) => {
    const result = migrateCommand(change, command);
    expect(result.command).toBe(
      command.replace(/"Particle"\.|Particle/, (match) =>
        match.startsWith('"') ? '"custom_particle".' : 'custom_particle',
      ),
    );
    expect(result.messages).toEqual([]);
  });

  test.each([
    'data modify storage a:b Particle set value {Particle:1}',
    'summon marker ~ ~ ~ {data:{Particle:{}}}',
    'give @s stick[custom_data={Particle:{}}]',
    'say {Particle:{}}',
  ])('data of the author stays the same: %s', (command) => {
    expect(migrateCommand(change, command)).toEqual({ command, messages: [] });
  });

  test('predicates', () => {
    const path = 'data/a/predicate/x.json';
    const predicate = (nbt: string) => ({
      condition: 'entity_properties',
      entity: 'this',
      predicate: { nbt },
    });
    const { text } = migrate(change, { [path]: predicate('{Particle:{}}') });
    expect(JSON.parse(text(path))).toEqual(predicate('{custom_particle:{}}'));
  });

  test('the executing entity is known within a command', () => {
    const rename = { at: entity('creeper'), rename: { Fuse: 'fuse' } };
    const command = 'execute as @e[type=creeper] run data merge entity @s {Fuse:1}';
    expect(migrateCommand(rename, command).command).toBe(command.replace('Fuse', 'fuse'));
  });

  test('a doubt is reported instead of guessing', () => {
    // Zombies and many other monsters have this property.
    const rename = { at: entity('zombie'), rename: { IsBaby: 'is_baby' } };
    const { command, messages } = migrateCommand(rename, 'data merge entity @s {IsBaby:1b}');
    expect(command).toBe('data merge entity @s {IsBaby:1b}');
    expect(messages).toEqual([expect.stringContaining('This may be the entity `zombie`')]);
  });
});

test('references are renamed in files, tags, commands and keys', () => {
  const sounds = { at: reference('sound_event'), rename: { 'block.sand.wind': 'new.wind' } };
  expect(migrateCommand(sounds, 'playsound block.sand.wind ambient @a').command).toBe(
    'playsound new.wind ambient @a',
  );
  const enchantments = { at: reference('enchantment'), rename: { sharpness: 'sharp' } };
  expect(migrateCommand(enchantments, 'give @s stick[enchantments={sharpness:1}]').command).toBe(
    'give @s stick[enchantments={sharp:1}]',
  );
  const { text } = migrate(
    { at: reference('tags/block'), rename: { old_tag: 'new_tag' } },
    {
      'data/minecraft/tags/block/old_tag.json': { values: ['stone'] },
      'data/a/tags/block/x.json': { values: ['#minecraft:old_tag', '#a:old_tag'] },
      'data/a/function/x.mcfunction': 'execute if block ~ ~ ~ #old_tag run say #old_tag',
    },
  );
  expect(text('data/minecraft/tags/block/new_tag.json')).toBe('{"values":["stone"]}');
  expect(JSON.parse(text('data/a/tags/block/x.json')).values).toEqual([
    '#minecraft:new_tag',
    '#a:old_tag',
  ]);
  expect(text('data/a/function/x.mcfunction')).toBe(
    'execute if block ~ ~ ~ #new_tag run say #old_tag',
  );
});

test('components and types are found in items, files and nested objects', () => {
  const change = { at: component('food'), rename: { nutrition: 'value' } };
  expect(migrateCommand(change, 'give @s stick[food={nutrition:1,saturation:1}] 2').command).toBe(
    'give @s stick[food={value:1,saturation:1}] 2',
  );
  const path = 'data/a/dimension/x.json';
  const dimension = {
    type: { effects: 'the_end', height: 16 },
    generator: { type: 'flat', settings: { layers: [] } },
  };
  const { text } = migrate(
    {
      at: type('DimensionType'),
      update: (value) => {
        value.seen = true;
      },
    },
    { [path]: dimension },
  );
  expect(JSON.parse(text(path)).type.seen).toBe(true);
});

test('an object that cannot be converted keeps its original content', () => {
  const command = 'kill @e[type=area_effect_cloud,nbt={Particle:{}}]';
  const { command: result, messages } = migrateCommand(
    {
      at: entity('area_effect_cloud'),
      rename: { Particle: 'custom_particle' },
      update: (_cloud, { report, isPattern }) => {
        if (isPattern) report.unsupported('This cannot be compared.');
      },
    },
    command,
  );
  expect(result).toBe(command);
  expect(messages).toEqual(['This cannot be compared.']);
});

describe('command storages', () => {
  const change = { at: entity('area_effect_cloud'), rename: { Particle: 'custom_particle' } };

  test.each([
    ['data modify storage a:b temp set from entity @s', 'data get storage a:b temp.Particle'],
    [
      'data modify storage a:b list append from entity @s Passengers[0]',
      'data modify storage a:b list[0].Particle set value {}',
    ],
    [
      'data modify storage a:b one set from entity @s\ndata modify storage c:d two set from storage a:b one',
      'data merge storage c:d {two:{Particle:{}},Particle:1}',
    ],
    [
      'execute as @e[type=area_effect_cloud] run data modify entity @s Passengers[0] set from storage a:b x',
      'data modify storage a:b x set value {Particle:{}}',
    ],
    [
      'data modify storage a:b temp set from entity @s',
      'tellraw @a {"storage":"a:b","nbt":"temp.Particle"}',
    ],
  ])('%s', (copy, use) => {
    const { command } = migrateCommand(change, `${copy}\n${use}`);
    expect(command).toBe(`${copy}\n${use.replace('Particle', 'custom_particle')}`);
  });

  test('other data in the same storage stays the same', () => {
    const commands =
      'data modify storage a:b temp set from entity @s\ndata get storage a:b other.Particle';
    expect(migrateCommand(change, commands)).toEqual({ command: commands, messages: [] });
  });
});

test('unknown properties do not hide what the data is', () => {
  const change = { at: entity('area_effect_cloud'), rename: { Particle: 'custom_particle' } };
  expect(migrateCommand(change, 'data merge entity @s {Particle:{},mine:1}').command).toBe(
    'data merge entity @s {custom_particle:{},mine:1}',
  );
});

test('commands in data of the author are converted as well', () => {
  const change = { at: entity('area_effect_cloud'), rename: { Particle: 'custom_particle' } };
  const command = `give @s stick[custom_data={Command:'data get entity @s Particle',note:"Particle"}]`;
  expect(migrateCommand(change, command).command).toBe(
    `give @s stick[custom_data={Command:"data get entity @s custom_particle",note:"Particle"}]`,
  );
});
