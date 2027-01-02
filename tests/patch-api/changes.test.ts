import { describe, expect, test } from 'vitest';
import { migrateDatapack, PatchCollection } from '../../src/engine/index.ts';
import {
  applyChanges,
  argument,
  type Change,
  component,
  components,
  type DataObject,
  embedded,
  entity,
  isObject,
  item,
  Literal,
  reference,
  renameKey,
  replaceProperties,
  type,
  type Usage,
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
    { id: '#a:old_tag', required: false },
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

describe('who executes a function', () => {
  const change = { at: entity('tnt'), rename: { Fuse: 'fuse' } };
  const merge = 'data merge entity @s {Fuse:5s}';
  const converted = 'data merge entity @s {fuse:5s}';
  const run = (files: Record<string, string>, command = merge) => {
    const all = Object.entries({ x: command, ...files }).map(([name, text]) => [
      name.includes('/') ? name : `data/a/functions/${name}.mcfunction`,
      text,
    ]);
    const versions: [string, string] = ['1.20.2', '1.20.3'];
    const { text, messages } = migrate(change, Object.fromEntries(all), versions);
    return { command: text('data/a/functions/x.mcfunction'), count: messages.length };
  };

  test.each([
    ['a selector', { caller: 'execute as @e[type=tnt] at @s run function a:x' }],
    ['a macro', { caller: 'execute as @e[type=tnt] run function a:x {n:1}' }],
    ['a macro name', { caller: '$execute as @e[type=tnt] run function a:$(n)' }],
    [
      'entities of which only one has the data',
      { b: 'execute as @e[type=tnt] run function a:x\nexecute as @e[type=pig] run function a:x' },
    ],
    ['a condition', { caller: 'execute if entity @s[type=tnt] run function a:x' }],
    ['`execute summon`', { caller: 'execute summon tnt run function a:x' }],
    ['another function', { b: 'function a:x', c: 'execute as @e[type=tnt] run function a:b' }],
    ['a loop', { caller: 'execute as @e[type=tnt] run function a:x', x: `${merge}\nfunction a:x` }],
    [
      'a function tag',
      {
        'data/a/tags/functions/all.json': '{"values":[{"id":"a:x"}]}',
        caller: 'execute as @e[type=tnt] run function #a:all',
      },
    ],
    [
      'the tag of a summoned entity',
      { b: 'summon tnt ~ ~ ~ {Tags:["bomb"]}', c: 'execute as @e[tag=bomb] run function a:x' },
    ],
    [
      'the tag of a passenger',
      {
        b: 'summon pig ~ ~ ~ {Tags:["p"],Passengers:[{id:"tnt",Tags:["bomb"]}]}',
        c: 'execute as @e[tag=bomb,tag=!p] run function a:x',
      },
    ],
    [
      'a tag that was added',
      { b: 'tag @e[type=tnt] add bomb', c: 'execute as @e[tag=bomb] run function a:x' },
    ],
  ])('is known from %s', (_name, files) => {
    expect(run(files).command.split('\n')[0]).toBe(converted);
    expect(run(files).count).toBe(0);
  });

  test.each([
    ['another entity', { caller: 'execute as @e[type=creeper] run function a:x' }],
    ['a player', { 'data/a/advancements/r.json': '{"rewards":{"function":"a:x"}}' }],
  ])('leaves %s alone', (_name, files) => {
    expect(run(files)).toEqual({ command: merge, count: 0 });
  });

  test.each([
    ['nobody calls it', {}],
    ['only the game calls it', { b: 'schedule function a:x 1t' }],
    [
      'several entities call it',
      {
        b: 'execute as @e[type=tnt] run function a:x\nexecute as @e[type=creeper] run function a:x',
      },
    ],
    ['one caller is unknown', { b: 'execute as @e[type=tnt] on origin run function a:x' }],
    [
      'a command block calls it',
      {
        b: 'execute as @e[type=tnt] run function a:x',
        c: 'setblock ~ ~ ~ command_block{Command:"execute as @e run function a:x"}',
      },
    ],
    [
      'an enchantment calls it',
      {
        b: 'execute as @e[type=tnt] run function a:x',
        'data/a/other/x.json': '{"type":"run_function","function":"a:x"}',
      },
    ],
  ])('is unknown if %s', (_name, files) => {
    expect(run(files)).toEqual({ command: merge, count: 1 });
  });

  test('a tag tells what a command selects', () => {
    const files = { b: 'summon tnt ~ ~ ~ {Tags:["bomb"]}' };
    expect(run(files, 'data get entity @e[tag=bomb,limit=1] Fuse').command).toBe(
      'data get entity @e[tag=bomb,limit=1] fuse',
    );
  });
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

describe('places with a syntax of their own', () => {
  const versions = ['1.20.2', '1.20.3'];
  const path = 'data/a/functions/x.mcfunction';
  const result = (change: Omit<Change, 'title'>, command: string) =>
    migrate(change, { [path]: command }, versions as [string, string]).text(path);

  test.each([
    ['particle block minecraft:grass ~ ~ ~', 'particle block minecraft:short_grass ~ ~ ~'],
    ['particle item grass{a:1b} ~ ~ ~', 'particle item short_grass{a:1b} ~ ~ ~'],
    ['particle dust 1 0 0 1 ~ ~ ~', 'particle dust 1 0 0 1 ~ ~ ~'],
    [
      'scoreboard objectives add a minecraft.mined:minecraft.grass',
      'scoreboard objectives add a minecraft.mined:minecraft.short_grass',
    ],
    ['scoreboard objectives add a used:grass', 'scoreboard objectives add a used:short_grass'],
    ['scoreboard objectives add a dummy', 'scoreboard objectives add a dummy'],
    [
      'give @s stick{CanPlaceOn:["grass","#a:grass","stone"]}',
      'give @s stick{CanPlaceOn:["short_grass","#a:grass","stone"]}',
    ],
  ])('identifiers in `%s`', (command, expected) => {
    const change = {
      at: [reference('block'), reference('item')],
      rename: { grass: 'short_grass' },
    };
    expect(result(change, command)).toBe(expected);
  });

  test('JSON with a placeholder stays JSON', () => {
    const change = { at: type('TextObject'), update: (text: DataObject) => void delete text.color };
    expect(result(change, '$tellraw @a {"text":$(count),"color":"Red","bold":true}')).toBe(
      '$tellraw @a {"text":$(count),"bold":true}',
    );
  });

  test('text components are arguments whose syntax can change', () => {
    const change = { at: argument('component'), rewrite: (text: string) => `"${text}"` };
    expect(result(change, 'tellraw @a 5')).toBe('tellraw @a "5"');
  });

  test('a value that a path refers to is converted from the inside to the outside', () => {
    const changes = applyChanges([
      { title: 'Text', at: embedded('text-component'), unwrap: (text) => `${text}1` },
      {
        title: 'Name',
        at: type('EntityBase'),
        values: { CustomName: { convert: (name) => `${name}2` } },
      },
    ]);
    const migrated = migrateDatapack({
      files: createPack({
        [path]:
          "data modify entity @s CustomName set value '0'\ndata merge entity @s {CustomName:'0'}",
      }),
      from: versions[0]!,
      to: versions[1]!,
      patches: PatchCollection.fromDirectories({ '1.20.2-to-1.20.3': testPatch(1, 2, changes) }),
    });
    expect(textOf(migrated.files, path)).toBe(
      'data modify entity @s CustomName set value "012"\ndata merge entity @s {CustomName:"012"}',
    );
  });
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
    ['kill @e[type=pig,nbt=!{Saddle:1b}]', 'kill @e[type=pig]'],
    ['kill @e[type=pig,nbt=!{Saddle:1b,Age:1}]', 'kill @e[type=pig]'],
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

test('commands can write a number that is in a list now', () => {
  const change: Omit<Change, 'title'> = {
    at: components(),
    values: {
      custom_model_data: {
        convert: (value) => ({ floats: [value] }),
        path: 'floats[0]',
        numberType: 'float',
      },
    },
  };
  const path = 'SelectedItem.components."minecraft:custom_model_data"';
  const migrateLine = (command: string) => {
    const file = 'data/a/function/x.mcfunction';
    const { text } = migrate(change, { [file]: command }, ['1.20.5', '1.20.6']);
    return [
      text(file),
      ...text('data/datapack_patcher/functions/a/x_1.mcfunction').trim().split('\n'),
    ];
  };
  expect(migrateLine(`data modify entity @s ${path} set from storage a:b c`)).toEqual([
    'function datapack_patcher:a/x_1',
    `execute if data storage a:b c run data modify entity @s ${path}.floats set value []`,
    `data modify entity @s ${path}.floats append from storage a:b c`,
  ]);
  expect(
    migrateLine(
      `execute as @a store result entity @s ${path} int 1 run scoreboard players get a b`,
    ),
  ).toEqual([
    'execute as @a run function datapack_patcher:a/x_1',
    `execute unless data entity @s ${path}.floats[0] run data modify entity @s ${path}.floats set value [0.0f]`,
    `execute store result entity @s ${path}.floats[0] float 1 run scoreboard players get a b`,
  ]);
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
  expect(tagAfter('clear @s #flowers', { [tag]: { values: ['allium', 'poppy'] } })).toEqual({
    values: ['minecraft:dandelion', 'allium', 'poppy'],
  });
});

describe('lists that became properties', () => {
  const versions: [string, string] = ['1.21.4', '1.21.5'];
  const files = (command: string) => ({ 'data/a/function/x.mcfunction': command });
  const generated = 'data/datapack_patcher/function/a/x_1.mcfunction';
  const split: Omit<Change, 'title'> = {
    at: [type('MobBase'), type('ArmorStand')],
    update: (mob) => {
      if (!Array.isArray(mob.HandItems)) return;
      const [mainhand, offhand] = mob.HandItems;
      mob.equipment = { ...(mainhand && { mainhand }), ...(offhand && { offhand }) };
      delete mob.HandItems;
    },
    paths: { HandItems: { entries: ['equipment.mainhand', 'equipment.offhand'] } },
  };

  test.each([
    ['data get entity @s HandItems[0].id', 'data get entity @s equipment.mainhand.id'],
    ['data get entity @s HandItems[-1]', 'data get entity @s equipment.offhand'],
    ['data remove entity @s HandItems[1]', 'data remove entity @s equipment.offhand'],
  ])('%s', (command, expected) => {
    expect(migrateCommand(split, command, versions)).toEqual({ command: expected, messages: [] });
  });

  test('copies of the whole list keep its structure', () => {
    const command = 'data modify storage a:b items set from entity @s HandItems';
    const { text, messages } = migrate(split, files(command), versions);
    expect(text('data/a/function/x.mcfunction')).toBe('function datapack_patcher:a/x_1');
    expect(text(generated)).toContain('entity @s equipment.mainhand');
    expect(text(generated)).toContain('entity @s equipment.offhand');
    expect(messages).toEqual([]);
  });

  test('a list that not all possible entities lost is reported', () => {
    const command = 'data get entity @s HandItems[0]';
    const result = migrateCommand({ ...split, at: type('MobBase') }, command, versions);
    expect(result).toEqual({
      command,
      messages: [expect.stringContaining('The command does not tell what this data belongs to')],
    });
  });

  test('commands that cannot handle a list are reported', () => {
    const { command, messages } = migrateCommand(split, 'data get entity @s HandItems', versions);
    expect(command).toBe('data get entity @s HandItems');
    expect(messages).toEqual([expect.stringContaining('`equipment.mainhand`')]);
  });

  const moved: Omit<Change, 'title'> = {
    at: entity('player'),
    paths: {
      Inventory: {
        movedEntries: [
          {
            path: 'equipment.head',
            identity: { Slot: new Literal('103b') },
            canMatch: ({ id }) => id === undefined || String(id).endsWith('_helmet'),
          },
        ],
      },
    },
  };

  test('copies append entries that the list lost', () => {
    const command = 'data modify storage a:b items set from entity @s Inventory';
    const { text, messages } = migrate(moved, files(command), versions);
    expect(text('data/a/function/x.mcfunction')).toBe('function datapack_patcher:a/x_1');
    expect(text(generated)?.trim()).toBe(
      [
        command,
        'execute if data entity @s equipment.head run data modify storage a:b items append value {Slot:103b}',
        'execute if data entity @s equipment.head run data modify storage a:b items[-1] merge from entity @s equipment.head',
      ].join('\n'),
    );
    expect(messages).toEqual([]);
  });

  test.each([
    'execute if data entity @s Inventory[{id:"iron_helmet"}] run say hi',
    'execute if entity @s[nbt={Inventory:[{id:"iron_helmet"}]}] run say hi',
  ])('%s becomes a predicate for all places', (command) => {
    const { text, messages } = migrate(moved, files(command), versions);
    const [, id] =
      /^execute if entity @s\[predicate=datapack_patcher:(\w+)\] run say hi$/.exec(
        text('data/a/function/x.mcfunction') ?? '',
      ) ?? [];
    const predicate = JSON.parse(text(`data/datapack_patcher/predicate/${id}.json`) ?? '');
    expect(
      predicate.terms.map((term: { predicate: { nbt: string } }) => term.predicate.nbt),
    ).toEqual(['{Inventory:[{id:"iron_helmet"}]}', '{equipment:{head:{id:"iron_helmet"}}}']);
    expect(messages).toEqual([]);
  });

  test.each([
    'execute as @a run data get entity @s Inventory[{Slot: 0b}]',
    'execute as @a run data get entity @s Inventory[{components:{a:{b:1b}}}].components.a.c',
  ])('a path to a single entry stays the same: %s', (command) => {
    expect(migrateCommand(moved, command, versions)).toEqual({ command, messages: [] });
  });

  test('tests for entries that the list still contains stay the same', () => {
    const command = 'execute if data entity @s Inventory[{id:"stick"}] run say hi';
    expect(migrateCommand(moved, command, versions)).toEqual({ command, messages: [] });
  });
});

describe('commands before a changed command', () => {
  const change: Omit<Change, 'title'> = {
    at: entity('zombie'),
    update: (zombie, { runFirst, report }) => {
      if (!('HandItems' in zombie) || runFirst?.('data remove entity @s HandItems')) return;
      if (runFirst) report.unsupported('Remove the items first.');
    },
  };
  const merge = 'data merge entity @s {HandItems:[]}';

  test.each([
    [`execute as @e[type=zombie] run ${merge}`, 'execute as @e[type=zombie] run function'],
    ['data merge entity @n[type=zombie] {HandItems:[]}', 'execute as @n[type=zombie] run function'],
  ])('%s', (command, expected) => {
    const path = 'data/a/function/x.mcfunction';
    const { text, messages } = migrate(change, { [path]: command });
    expect(text(path)).toBe(`${expected} datapack_patcher:a/x_1`);
    expect(text('data/datapack_patcher/function/a/x_1.mcfunction')?.trim()).toBe(
      `data remove entity @s HandItems\n${merge}`,
    );
    expect(messages).toEqual([]);
  });

  test('a command whose result is stored stays a single one', () => {
    const command = `execute as @e[type=zombie] store success score a b run ${merge}`;
    expect(migrateCommand(change, command)).toEqual({
      command,
      messages: ['Remove the items first.'],
    });
  });
});

describe('text that became data', () => {
  const change: Omit<Change, 'title'> = {
    at: embedded('text-component'),
    unwrap: (text) => JSON.parse(text),
    recognize: (text) => text.startsWith('{"text"'),
  };
  const migrateText = (command: string) => migrateCommand(change, command, ['1.21.4', '1.21.5']);

  test.each([
    [`give @s stick[custom_name='{"text":"a"}']`, 'give @s stick[custom_name={text:"a"}]'],
    [`summon pig ~ ~ ~ {CustomName:'"a"'}`, 'summon pig ~ ~ ~ {CustomName:"a"}'],
    [
      `data modify entity @s CustomName set value '{"text":"a"}'`,
      'data modify entity @s CustomName set value {text:"a"}',
    ],
    [
      'data modify storage a:b c set string entity @s CustomName',
      'data modify storage a:b c set from entity @s CustomName',
    ],
  ])('%s', (command, expected) => {
    expect(migrateText(command)).toEqual({ command: expected, messages: [] });
  });

  test('data of the author that looks like text is converted with a warning', () => {
    const { command, messages } = migrateText(`data modify storage a:b c set value '{"text":"a"}'`);
    expect(command).toBe('data modify storage a:b c set value {text:"a"}');
    expect(messages).toEqual([expect.stringContaining('looks like a text component')]);
  });

  test('a storage that is interpreted contains text', () => {
    const { command, messages } = migrateText(
      `data modify storage a:b c set value '"a"'\ntellraw @a {"nbt":"c","storage":"a:b","interpret":true}`,
    );
    expect(command).toContain('data modify storage a:b c set value "a"\n');
    expect(messages).toEqual([]);
  });
});

describe('where conditions and loot functions read data', () => {
  test('a condition tells the type of the entity', () => {
    const change = { at: entity('phantom'), rename: { Size: 'size' } };
    const command = (id: string, name: string) =>
      `execute if entity @s[type=${id}] run data get entity @s ${name}`;
    const versions = ['1.21.4', '1.21.5'];
    for (const [id, name] of [
      ['slime', 'Size'],
      ['phantom', 'size'],
    ] as const) {
      const result = migrateCommand(change, command(id, 'Size'), versions);
      expect(result).toEqual({ command: command(id, name), messages: [] });
    }
  });

  test.each([
    ['this', 'custom_particle'],
    [{ type: 'context', target: 'this' }, 'custom_particle'],
    ['block_entity', 'Particle'],
    [{ type: 'storage', source: 'a:b' }, 'Particle'],
  ])('copies of custom data from %j', (source, expected) => {
    const path = 'data/a/item_modifier/x.json';
    const copy = {
      function: 'minecraft:copy_custom_data',
      source,
      ops: [{ source: 'Particle', target: 'a', op: 'replace' }],
    };
    const change = { at: entity('area_effect_cloud'), rename: { Particle: 'custom_particle' } };
    const { text } = migrate(change, { [path]: copy });
    expect(JSON.parse(text(path)!).ops[0].source).toBe(expected);
  });
});

test('the closest replacement of an identifier is reported', () => {
  const change = {
    at: reference('sound_event'),
    rename: { 'entity.wolf.howl': 'entity.wolf.growl' },
    difference: 'The sound is a different one.',
  };
  const { command, messages } = migrateCommand(change, 'playsound entity.wolf.howl master @a', [
    '1.21.4',
    '1.21.5',
  ]);
  expect(command).toBe('playsound entity.wolf.growl master @a');
  expect(messages).toEqual(['The sound is a different one.']);
});

test('every migrated datapack gets the definitions of removed tags', () => {
  const patch = testPatch(
    1,
    2,
    applyChanges([
      { title: 'Test', at: reference('tags/block'), define: { old_example: ['dirt'] } },
      { title: 'Test', at: reference('recipe'), rename: { sugar: 'sugar_from_sugar_cane' } },
    ]),
  );
  const patches = PatchCollection.fromDirectories({ '1.14.4-to-1.15': patch });
  const files = createPack({
    'data/a/functions/x.mcfunction': 'execute if block ~ ~ ~ #old_example run say hi',
    'data/minecraft/recipes/sugar.json': '{}',
  });
  for (let run = 0; run < 2; run++) {
    const result = migrateDatapack({ files, from: '1.14.4', to: '1.15', patches });
    expect(
      JSON.parse(textOf(result.files, 'data/minecraft/tags/blocks/old_example.json')!),
    ).toEqual({
      values: ['minecraft:dirt'],
    });
    expect(result.files?.has('data/minecraft/recipes/sugar_from_sugar_cane.json')).toBe(true);
  }
});

describe('commands that the next version rejects', () => {
  const change = { at: reference('item'), rename: { no_such_item: 'stick' } };
  const versions = ['1.21.8', '1.21.9'];

  test('a command becomes a comment, so the game loads the others', () => {
    const { command, messages } = migrateCommand(
      change,
      'say a\n  gamerule spawnChunkRadius 0\nsay b',
      versions,
    );
    expect(command).toBe('say a\n# gamerule spawnChunkRadius 0\nsay b');
    expect(messages).toEqual([expect.stringContaining('It is a comment now')]);
  });

  test('a command that was rejected before stays', () => {
    const { command } = migrateCommand(change, 'say a\ngamerule noSuchRule 0', versions);
    expect(command).toBe('say a\ngamerule noSuchRule 0');
  });

  test('a command in a command block stays', () => {
    const line = 'setblock ~ ~ ~ command_block{Command:"gamerule spawnChunkRadius 0"}';
    const { command, messages } = migrateCommand(change, line, versions);
    expect(command).toBe(line);
    expect(messages).toEqual([expect.stringContaining('does not cover it yet')]);
  });
});

describe('names that follow from an identifier', () => {
  const change = { at: reference('block'), rename: { chain: 'iron_chain' } };
  const versions = ['1.21.8', '1.21.9'];

  test('the key of a translation', () => {
    const text = (id: string) => `tellraw @a ["",{translate:"block.minecraft.${id}"}]`;
    expect(migrateCommand(change, text('chain'), versions).command).toBe(text('iron_chain'));
  });

  test('a short name is only reported if it is an id', () => {
    const set = (value: string) =>
      migrateCommand(change, `data modify storage a:b x set value ${value}`, versions).messages;
    expect(set('{id:"chain"}')).toEqual([expect.stringContaining('may refer to')]);
    expect(set('{name:"chain"}')).toEqual([]);
  });
});

test('a particle without options can get some', () => {
  const change = {
    at: type('FlashParticle'),
    update: (particle: DataObject) => {
      particle.color ??= [1, 1, 1, 1];
    },
  };
  const { command } = migrateCommand(change, 'particle flash ~ ~ ~', ['1.21.8', '1.21.9']);
  expect(command).toBe('particle flash{color:[1,1,1,1]} ~ ~ ~');
});

describe('tags that lost entries', () => {
  const change = {
    at: reference('tags/item'),
    narrowed: { dirt: ['#minecraft:dirt', '#minecraft:mud'] },
  };
  const versions: [string, string] = ['1.21.11', '26.1'];
  const path = 'data/a/function/x.mcfunction';

  test('datapacks use the previous content', () => {
    const { text } = migrate(change, { [path]: 'clear @s #dirt' }, versions);
    expect(text(path)).toBe('clear @s #datapack_patcher:old_dirt');
    expect(JSON.parse(text('data/datapack_patcher/tags/item/old_dirt.json')!)).toEqual({
      values: ['#minecraft:dirt', '#minecraft:mud'],
    });
  });

  test('a datapack that replaces the tag decides itself', () => {
    const files = {
      [path]: 'clear @s #dirt',
      'data/minecraft/tags/item/dirt.json': { replace: true, values: ['stick'] },
    };
    expect(migrate(change, files, versions).text(path)).toBe('clear @s #dirt');
  });
});

test('data that is copied into itself does not stop the analysis of shown data', () => {
  const kinds: unknown[] = [];
  const change = {
    at: type('TextObject'),
    update: (text: DataObject, { kindOfShownData }: Usage) => {
      kinds.push(kindOfShownData?.(text));
    },
  };
  migrateCommand(
    change,
    [
      'data modify storage a:b x.old set from storage a:b x',
      'data modify storage a:b x.name set value "text"',
      'tellraw @a {storage:"a:b",nbt:"x.old.old.name"}',
    ].join('\n'),
  );
  expect(kinds).toContain('text');
});

describe('values that are replaced as a whole', () => {
  const versions: [string, string] = ['26.3', '26.4'];
  const path = 'data/a/loot_table/x.json';
  const table = (rolls: unknown) => ({ pools: [{ rolls, entries: [] }] });
  const change = {
    at: type('IntNumberProviderRef'),
    replace: (value: unknown) => (typeof value === 'number' ? Math.round(value) : 'a:b'),
  };

  test.each([
    [1.6, 2],
    [{ min: 1, max: 2 }, 'a:b'],
  ])('%j becomes %j', (rolls, expected) => {
    const { text } = migrate(change, { [path]: table(rolls) }, versions);
    expect(JSON.parse(text(path)!)).toEqual(table(expected));
  });

  test('inline content of commands has the same meaning as files', () => {
    const { command } = migrateCommand(
      { ...change, replace: () => 'a:b' },
      'loot give @s loot {pools:[{rolls:{min:1,max:2},entries:[]}]}',
      versions,
    );
    expect(command).toBe('loot give @s loot {pools:[{rolls:"a:b",entries:[]}]}');
  });

  test('undefined removes the property', () => {
    const { text } = migrate(
      { ...change, replace: () => undefined },
      { [path]: table(1) },
      versions,
    );
    expect(JSON.parse(text(path)!)).toEqual({ pools: [{ entries: [] }] });
  });
});

test('a command can change a block before it writes its data', () => {
  const change = {
    at: type('SignText'),
    update: (_text: DataObject, { runFirst }: Usage) => {
      runFirst?.('data modify block @s is_waxed set value true');
    },
  };
  const path = 'data/a/function/x.mcfunction';
  const command = 'data modify block ~ ~1 ~ front_text set value {color:"red"}';
  const { text } = migrate(change, { [path]: command }, ['26.2', '26.3']);
  expect(text(path)).toBe('function datapack_patcher:a/x_1');
  expect(text('data/datapack_patcher/function/a/x_1.mcfunction')).toBe(
    `data modify block ~ ~1 ~ is_waxed set value true\n${command}\n`,
  );
});

test('a change can depend on the files of the datapack', () => {
  const answers: boolean[] = [];
  const change = {
    at: type('PlacedFeature'),
    update: (_feature: DataObject, { hasFile }: Usage) => {
      answers.push(hasFile('worldgen/configured_feature', 'kelp'), hasFile('recipe', 'kelp'));
    },
  };
  const files = {
    'data/a/worldgen/placed_feature/x.json': { feature: 'kelp', placement: [] },
    'data/minecraft/worldgen/configured_feature/kelp.json': {},
  };
  migrate(change, files, ['26.2', '26.3']);
  expect(answers).toEqual([true, false]);
});

test('text in properties that the game ignores needs no warning', () => {
  const change = {
    at: reference('worldgen/block_state_provider_type'),
    rename: { simple_state_provider: 'simple' },
  };
  const feature = {
    type: 'tree',
    config: { sapling_provider: { type: 'minecraft:simple_state_provider' } },
  };
  const path = 'data/a/worldgen/configured_feature/x.json';
  const { messages } = migrate(change, { [path]: feature }, ['26.2', '26.3']);
  expect(messages.filter(({ message }) => message.includes('may refer'))).toEqual([]);
});

describe('particles are typed objects in every command', () => {
  const change = {
    at: [type('Particle'), reference('particle_type')],
    update: (particle: DataObject) => {
      if (particle.type !== 'item_snowball') return;
      particle.type = 'item';
      particle.item = 'snowball';
    },
    becomes: { item_snowball: { ids: ['item'] } },
  };
  const versions: [string, string] = ['26.3', '26.4'];

  test.each([
    ['particle item_snowball ~ ~ ~', 'particle item{item:"snowball"} ~ ~ ~'],
    ['particle item{item: "stone"} ~ ~ ~', 'particle item{item: "stone"} ~ ~ ~'],
  ])('%s', (command, expected) => {
    expect(migrateCommand(change, command, versions).command).toBe(expected);
  });

  test('a command that only writes the type is reported', () => {
    const { messages } = migrateCommand(
      change,
      'data modify entity @e[type=area_effect_cloud,limit=1] custom_particle.type set value "item_snowball"',
      versions,
    );
    expect(messages).toHaveLength(1);
  });
});

test('paths lead through equipment slots', () => {
  const { command } = migrateCommand(
    { at: component('equippable'), rename: { asset_id: 'model' } },
    'data get entity @s equipment.head.components."minecraft:equippable".asset_id',
  );
  expect(command).toBe('data get entity @s equipment.head.components."minecraft:equippable".model');
});

describe('data that `execute summon` cannot contain', () => {
  const change = {
    at: entity('item_display'),
    update: (display: DataObject) => {
      display.transformation ??= { scale: 'x' };
    },
  };
  const versions = ['1.19.4', '1.20'];

  test('a generated function sets it', () => {
    const path = 'data/a/functions/x.mcfunction';
    const command = 'execute summon item_display run say hi';
    const { text } = migrate(change, { [path]: command }, versions as [string, string]);
    expect(text(path)).toBe('execute summon item_display run function datapack_patcher:a/x_1');
    expect(text('data/datapack_patcher/functions/a/x_1.mcfunction')).toBe(
      'data merge entity @s {transformation:{scale:"x"}}\nsay hi\n',
    );
  });

  test.each([
    'execute store result score @s a summon item_display run say hi',
    'execute summon item_display as @p run say hi',
  ])('%s is reported', (command) => {
    const path = 'data/a/functions/x.mcfunction';
    const result = migrate(change, { [path]: command }, versions as [string, string]);
    expect(result.text(path)).toBe(command);
    expect(result.messages).toHaveLength(1);
  });
});

test('a value follows its property into a list', () => {
  const change = {
    at: type('OldSign'),
    update: (sign: DataObject) => {
      const { Text1, ...others } = sign;
      if (Text1 === undefined) return;
      replaceProperties(sign, Object.entries({ ...others, lines: [Text1] }));
    },
    paths: { Text1: { path: 'lines[0]' } },
  };
  const path = 'data/a/functions/x.mcfunction';
  const command = 'data modify block ~ ~ ~ Text1 set value "a"';
  const { text } = migrate(change, { [path]: command }, ['1.19.4', '1.20']);
  expect(text(path)).toBe('data modify block ~ ~ ~ lines[0] set value "a"');
});

describe('identifiers that were merged into others', () => {
  const change = { at: reference('entity_type'), merged: { donkey: 'horse' } };

  test('references change, but files for the old entry stay', () => {
    const biomes = { at: reference('worldgen/biome'), merged: { taiga: 'plains' } };
    const path = 'data/minecraft/worldgen/biome/taiga.json';
    const { text } = migrate(biomes, {
      [path]: {},
      'data/a/function/x.mcfunction': 'locate biome taiga',
    });
    expect(text('data/a/function/x.mcfunction')).toBe('locate biome plains');
    expect(text(path)).toBe('{}');
  });

  test('selectors and data change', () => {
    expect(migrateCommand(change, 'kill @e[type=donkey]').command).toBe('kill @e[type=horse]');
  });
});

test('particles can change their syntax', () => {
  const rewrite = (particle: string) => particle.replace(/^flame$/, 'small_flame');
  const change = { at: argument('particle'), rewrite, mentions: ['flame'] };
  expect(migrateCommand(change, 'particle flame ~ ~ ~').command).toBe('particle small_flame ~ ~ ~');
});

describe('identifiers that are one of their own successors', () => {
  const change = {
    at: reference('block'),
    becomes: { cauldron: { ids: ['cauldron', 'water_cauldron'] } },
  };
  const predicate = JSON.stringify({ condition: 'block_state_property', block: 'cauldron' });
  const path = 'data/a/predicate/x.json';

  test('tags get all of them, and single references stay without a report', () => {
    const tag = 'data/a/tags/block/x.json';
    const { text, messages } = migrate(change, {
      [path]: JSON.parse(predicate),
      [tag]: { values: ['cauldron'] },
    });
    expect(JSON.parse(text(tag))).toEqual({ values: ['cauldron', 'water_cauldron'] });
    expect(JSON.parse(text(path))).toEqual(JSON.parse(predicate));
    expect(messages).toEqual([]);
  });
});

test.each([
  ['block_state', 'setblock ~ ~ ~ stone'],
  ['block_predicate', 'execute if block ~ ~ ~ stone'],
])('blocks can change their syntax: %s', (parser, command) => {
  const rewrite = (block: string) => `${block}[a=b]`;
  const change = { at: argument(parser), rewrite, mentions: ['stone'] };
  expect(migrateCommand(change, command).command).toBe(`${command}[a=b]`);
  const other = { ...change, at: argument('particle') };
  expect(migrateCommand(other, command).command).toBe(command);
});

describe('data that a condition replaces', () => {
  const change = {
    at: type('EntityBase'),
    update: (data: DataObject, { checkInstead, isPattern }: Usage) => {
      if (!isPattern || !checkInstead || data.Air === undefined) return;
      delete data.Air;
      checkInstead({ condition: 'minecraft:killed_by_player' });
    },
    mentions: ['Air'],
  };
  const versions = ['1.15.2', '1.16'];

  test.each([
    ['{Air:0s}', /^kill @e\[predicate=datapack_patcher:entity_\w+\]$/],
    [
      '{Air:0s,OnGround:1b}',
      /^kill @e\[nbt=\{OnGround:1b\},predicate=datapack_patcher:entity_\w+\]$/,
    ],
    ['!{Air:0s}', /^kill @e\[predicate=!datapack_patcher:entity_\w+\]$/],
    ['!{Air:0s,OnGround:1b}', /^kill @e\[predicate=!datapack_patcher:all_\w+\]$/],
  ])('selectors with %s', (nbt, expected) => {
    expect(migrateCommand(change, `kill @e[nbt=${nbt}]`, versions).command).toMatch(expected);
  });
});

test('a type and the data of a selector can change together', () => {
  const change = { at: reference('entity_type'), rename: { pig: 'cow' } };
  const { command, messages } = migrateCommand(change, 'kill @e[type=pig,nbt=!{OnGround:1b}]');
  expect(command).toBe('kill @e[type=cow,nbt=!{OnGround:1b}]');
  expect(messages).toEqual([]);
});
