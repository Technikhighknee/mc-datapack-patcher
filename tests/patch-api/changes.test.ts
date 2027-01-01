import { describe, expect, test } from 'vitest';
import { migrateDatapack, PatchCollection } from '../../src/engine/index.ts';
import {
  applyChanges,
  argument,
  type Change,
  component,
  components,
  entity,
  isObject,
  item,
  reference,
  renameKey,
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

describe('paths and values follow from the change of an object', () => {
  const versions = ['1.20.4', '1.20.5'];
  const nest: Omit<Change, 'title'> = {
    at: item(),
    paths: {
      Enchantments: { path: 'magic.levels', isMap: true, advice: 'Use `levels`.' },
      HideFlags: { advice: 'Nothing can be hidden.' },
    },
    update: (tag) => {
      const { Damage, Enchantments, HideFlags: _flags, ...others } = tag;
      for (const key of Object.keys(tag)) delete tag[key];
      if (Damage !== undefined) tag.state = { damage: Damage };
      if (Array.isArray(Enchantments) && Enchantments.length > 0) {
        const entries = Enchantments.filter(isObject);
        const known = entries.filter(({ id }) => id !== undefined);
        if (known.length === 0) tag.shines = true;
        else {
          const levels = known.map(({ id, lvl }) => [String(id), lvl]);
          tag.magic = { levels: Object.fromEntries(levels) };
        }
      }
      if (Object.keys(others).length > 0) tag.own = others;
    },
  };
  const S = 'SelectedItem.tag';

  test.each([
    [`data get entity @s ${S}.Damage`, `data get entity @s ${S}.state.damage`],
    [`data get entity @s ${S}.mana`, `data get entity @s ${S}.own.mana`],
    [`data get entity @s ${S}.wand{id:"a"}.x`, `data get entity @s ${S}.own.wand{id:"a"}.x`],
    [`data remove entity @s ${S}.wand{id:"a"}`, `data remove entity @s ${S}.own.wand{id:"a"}`],
    [`data remove entity @s ${S}.list[{a:1b}]`, `data remove entity @s ${S}.own.list[{a:1b}]`],
    [`data get entity @s ${S}.list[2].a`, `data get entity @s ${S}.own.list[2].a`],
    [
      `data get entity @s ${S}.Enchantments[{id:"a"}].lvl`,
      `data get entity @s ${S}.magic.levels.a`,
    ],
    [
      `data modify entity @s ${S}.Enchantments set value [{id:"a",lvl:1}]`,
      `data modify entity @s ${S}.magic.levels set value {a:1}`,
    ],
    [
      `data modify entity @s ${S}.Enchantments append value {id:"a",lvl:1}`,
      `data modify entity @s ${S}.magic.levels merge value {a:1}`,
    ],
    [
      `data modify entity @s ${S}.Enchantments set value []`,
      `data modify entity @s ${S}.magic.levels set value {}`,
    ],
    [
      `data modify entity @s ${S}.Enchantments set value [{}]`,
      `data modify entity @s ${S}.shines set value true`,
    ],
    ['data get storage a:b x.tag.Damage', 'data get storage a:b x.tag.state.damage'],
    ['data get storage a:b x.tag.mana', 'data get storage a:b x.tag.mana'],
    ['$data get entity @s $(x).tag.Damage', '$data get entity @s $(x).tag.state.damage'],
  ])('%s', (command, expected) => {
    expect(migrateCommand(nest, command, versions)).toEqual({ command: expected, messages: [] });
  });

  test('a path without a new form keeps its content and is reported', () => {
    const command = `data get entity @s ${S}.HideFlags`;
    const messages = ['Nothing can be hidden.'];
    expect(migrateCommand(nest, command, versions)).toEqual({ command, messages });
  });

  test('conversions know the item, also from a filter in the path', () => {
    const onlySticks: Omit<Change, 'title'> = {
      at: item(),
      update: (tag, { parents }) => {
        if (parents.at(-1)?.value.id === 'stick') renameKey(tag, 'a', 'b');
      },
    };
    const command = (id: string, key: string) =>
      `data get entity @s Inventory[{id:"${id}"}].tag.${key}`;
    expect(migrateCommand(onlySticks, command('stick', 'a'), versions).command).toBe(
      command('stick', 'b'),
    );
    expect(migrateCommand(onlySticks, command('stone', 'a'), versions).command).toBe(
      command('stone', 'a'),
    );
  });
});

test('a check keeps its content if a part of it was given up', () => {
  const change: Omit<Change, 'title'> = {
    at: entity('pig'),
    update: (pig, { report }) => {
      if (pig.Saddle === undefined) return;
      delete pig.Saddle;
      report.unsupported('No saddle.');
    },
  };
  const command = 'execute as @e[type=pig,nbt={Saddle:1b,Age:1}] run say hi';
  expect(migrateCommand(change, command)).toEqual({ command, messages: ['No saddle.'] });
});

test('a path that may belong to a changed object is reported', () => {
  const change: Omit<Change, 'title'> = {
    at: type('Arrow'),
    mentions: ['Color'],
    update: (arrow) => renameKey(arrow, 'Color', 'tint'),
  };
  const command = 'data get entity @s Color';
  const result = migrateCommand(change, command, ['1.20.4', '1.20.5']);
  expect(result.command).toBe(command);
  expect(result.messages).toHaveLength(1);
});

test('objects in a list can disappear or become several ones', () => {
  const change: Omit<Change, 'title'> = {
    at: type('ItemStack'),
    split: (stack) => (stack.id === 'air' ? [] : [stack, { ...stack }]),
  };
  const command = (items: string) => `setblock ~ ~ ~ chest{Items:[${items}]}`;
  const result = migrateCommand(change, command('{id:"air"},{id:"stone"}'), ['1.20.4', '1.20.5']);
  expect(result.command).toBe(command('{id:"stone"},{id:"stone"}'));
});

test('arguments are rewritten after their content', () => {
  const change: Omit<Change, 'title'> = {
    at: argument('item_predicate'),
    rewrite: (text) => text.replace('{', '[').replace('}', ']'),
  };
  const result = migrateCommand(change, 'clear @s stick{a:1}', ['1.20.4', '1.20.5']);
  expect(result.command).toBe('clear @s stick[a:1]');
});

test('the type of a number tells entities apart', () => {
  const change: Omit<Change, 'title'> = { at: type('Arrow'), rename: { Color: 'tint' } };
  const command = (value: string) => `execute as @e[nbt={Color:${value}}] run say hi`;
  const versions = ['1.20.4', '1.20.5'];
  expect(migrateCommand(change, command('8b'), versions)).toEqual({
    command: command('8b'),
    messages: [],
  });
  expect(migrateCommand(change, command('8'), versions).messages).toHaveLength(1);
});

test('fixed values are renamed by their type', () => {
  const change: Omit<Change, 'title'> = {
    at: type('EntityTarget'),
    rename: { killer: 'attacker' },
  };
  const command = (entity: string) =>
    `execute if predicate {condition:"entity_properties",entity:"${entity}",predicate:{team:"killer"}} run say killer`;
  const result = migrateCommand(change, command('killer'), ['1.20.5', '1.20.6']);
  expect(result.command).toBe(command('attacker'));
});

test('paths lead into item components', () => {
  const change: Omit<Change, 'title'> = {
    at: component('attribute_modifiers'),
    rename: { modifiers: 'entries' },
  };
  const command = (key: string, component = 'minecraft:attribute_modifiers') =>
    `data get entity @s SelectedItem.components."${component}".${key}[0].amount`;
  const migrate = (text: string) => migrateCommand(change, text, ['1.20.5', '1.20.6']).command;
  expect(migrate(command('modifiers'))).toBe(command('entries'));
  expect(migrate(command('modifiers', 'minecraft:custom_data'))).toBe(
    command('modifiers', 'minecraft:custom_data'),
  );
});

test('old item data that no change concerns keeps its notation', () => {
  const change: Omit<Change, 'title'> = {
    at: type('EntityTarget'),
    rename: { killer: 'attacker' },
  };
  const command = String.raw`clear @s stick{display:{Name:"\"A\""}}`;
  expect(migrateCommand(change, command, ['1.20.5', '1.20.6']).command).toBe(command);
});

describe('identifiers that became several ones', () => {
  const change: Omit<Change, 'title'> = {
    at: reference('entity_type'),
    becomes: { boat: { ids: ['minecraft:oak_boat', 'minecraft:birch_boat'] } },
  };
  const migrate = (command: string) =>
    migrateCommand(change, command, ['1.20.5', '1.20.6']).command;

  test('selectors use a tag', () => {
    expect(migrate('kill @e[type=boat,tag=a]')).toBe('kill @e[type=#datapack_patcher:boat,tag=a]');
    expect(migrate('kill @e[type=!minecraft:boat]')).toBe('kill @e[type=!#datapack_patcher:boat]');
  });

  test('the author chooses where only one is possible', () => {
    const result = migrateCommand(change, 'summon boat', ['1.20.5', '1.20.6']);
    expect(result.command).toBe('summon boat');
    expect(result.messages).toEqual([expect.stringContaining('Choose the one that fits')]);
  });
});

describe('the type of an entity and its data', () => {
  const change: Omit<Change, 'title'> = {
    at: type('Pig'),
    update: (pig) => {
      if (pig.Saddle === undefined) return;
      delete pig.Saddle;
      pig.id = 'minecraft:horse';
    },
    mentions: ['Saddle'],
  };
  const migrate = (command: string) =>
    migrateCommand(change, command, ['1.20.5', '1.20.6']).command;

  test.each([
    ['summon pig ~ ~ ~ {Saddle:1b,Tags:["a"]}', 'summon minecraft:horse ~ ~ ~ {Tags:["a"]}'],
    ['summon pig ~ ~ ~ {Tags:["a"]}', 'summon pig ~ ~ ~ {Tags:["a"]}'],
    ['kill @e[nbt={Saddle:1b},type=pig,tag=a]', 'kill @e[type=minecraft:horse,tag=a]'],
    ['kill @e[type=pig,nbt=!{Saddle:1b}]', 'kill @e[type=pig,type=!minecraft:horse]'],
  ])('%s', (before, after) => {
    expect(migrate(before)).toBe(after);
  });
});

test('values of components tell where commands read them', () => {
  const change: Omit<Change, 'title'> = {
    at: components(),
    values: {
      custom_model_data: { convert: (value) => ({ floats: [value] }), path: 'floats[0]' },
    },
  };
  const migrate = (command: string) =>
    migrateCommand(change, command, ['1.20.5', '1.20.6']).command;
  const path = 'SelectedItem.components."minecraft:custom_model_data"';
  expect(migrate(`data get entity @s ${path}`)).toBe(`data get entity @s ${path}.floats[0]`);
  expect(migrate(`execute if data entity @s ${path}`)).toBe(`execute if data entity @s ${path}`);
  expect(migrate(`data modify entity @s ${path} set value 5`)).toBe(
    `data modify entity @s ${path} set value {floats:[5]}`,
  );
});

test('datapacks define a removed tag only if they use it', () => {
  const change: Omit<Change, 'title'> = {
    at: reference('tags/item'),
    define: { flowers: ['dandelion', 'poppy'] },
  };
  const tag = 'data/minecraft/tags/item/flowers.json';
  const tagAfter = (command: string, files: Record<string, unknown> = {}) => {
    const path = 'data/a/function/b.mcfunction';
    const text = migrate(change, { ...files, [path]: command }).text(tag);
    return text && JSON.parse(text);
  };

  expect(tagAfter('say #flowers')).toBe('');
  expect(tagAfter('clear @s #flowers')).toEqual({
    values: ['minecraft:dandelion', 'minecraft:poppy'],
  });
  expect(tagAfter('clear @s #flowers', { [tag]: { values: ['a:tulip', 'poppy'] } })).toEqual({
    values: ['minecraft:dandelion', 'a:tulip', 'poppy'],
  });
});
