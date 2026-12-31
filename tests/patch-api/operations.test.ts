import { describe, expect, test } from 'vitest';
import { migrateDatapack } from '../../src/engine/index.ts';
import {
  moveResources,
  type Operation,
  renameIdentifiers,
  renameProperty,
  updateCommandData,
  updateCommands,
  updateItemComponent,
  updateObjects,
} from '../../src/patch-api/index.ts';
import { createPack, singlePatch, textOf } from '../helpers.ts';

function apply(files: Record<string, unknown>, ...operations: Operation[]) {
  const result = migrateDatapack({
    files: createPack(files),
    from: 'a',
    to: 'b',
    patches: singlePatch(...operations),
  });
  return {
    files: result.files!,
    messages: result.report.steps[0]!.diagnostics.map((diagnostic) => diagnostic.message),
  };
}

/** Applies operations to a single command. */
function applyToCommand(command: string, ...operations: Operation[]) {
  const { files, messages } = apply({ 'data/x/function/f.mcfunction': command }, ...operations);
  return { command: textOf(files, 'data/x/function/f.mcfunction'), messages };
}

describe('updateItemComponent', () => {
  const rename = updateItemComponent({
    title: 'Rename',
    component: 'old',
    update: (components) => components.rename('old', 'new'),
  });

  test.each([
    ['give @s stick[old=1]', 'give @s stick[minecraft:new=1]'],
    [
      'give @s stick[a=1,minecraft:old={x:[1b, 2b]},b="]"] 2',
      'give @s stick[a=1,minecraft:new={x:[1b, 2b]},b="]"] 2',
    ],
    ['give @s stick[!old]', 'give @s stick[!minecraft:new]'],
    [
      'data merge entity @s {Item:{id:"a",components:{old:1b}}}',
      'data merge entity @s {Item:{id:"a",components:{"minecraft:new":1b}}}',
    ],
    [
      'clear @s *[old=1,damage~{durability:1}]',
      'clear @s *[minecraft:new=1,damage~{durability:1}]',
    ],
  ])('%s', (input, expected) => {
    expect(applyToCommand(input, rename)).toEqual({ command: expected, messages: [] });
  });

  test.each([
    'setblock ~ ~ ~ furnace[facing=north]{Items: []}',
    'kill @e[type=pig, tag=old]',
    'say stick[old=1]',
    'scoreboard players set old old 1',
    'give @s stick[old~{}]',
  ])('leaves %s alone', (input) => {
    expect(applyToCommand(input, rename)).toEqual({ command: input, messages: [] });
  });

  test('reports data paths', () => {
    const { messages } = applyToCommand(
      'data get entity @s Item.components."minecraft:old"',
      rename,
    );
    expect(messages[0]).toMatch(/refers to the `old` component/);
  });
});

test('renameIdentifiers keeps the namespace style and reports other mentions', () => {
  const operation = renameIdentifiers({
    registry: 'thing',
    ids: { 'old.name': 'name' },
    properties: ['thing'],
    commandArguments: { use: 0 },
  });
  expect(
    applyToCommand('use old.name {thing:"minecraft:old.name",text:"old.name"}', operation),
  ).toEqual({
    command: 'use name {thing:"minecraft:name",text:"old.name"}',
    messages: [expect.stringContaining('"old.name" may refer to the thing')],
  });
  expect(applyToCommand('use old.name.longer', operation).messages).toEqual([]);
  expect(applyToCommand('other mypack:old.name', operation).messages).toEqual([]);
  expect(applyToCommand('other minecraft:old.name', operation).messages).toHaveLength(1);
});

test('updateCommandData visits every kind of embedded data', () => {
  const operation = updateCommandData({
    title: 'Mark',
    update: (compound) => {
      compound.x = 1;
    },
  });
  const { command } = applyToCommand(
    'execute if entity @e[nbt={a:1b},nbt=!{b:2}] run summon pig ~ ~ ~ {c:[{}]}',
    operation,
  );
  expect(command).toBe(
    'execute if entity @e[nbt={a:1b,x:1},nbt=!{b:2,x:1}] run summon pig ~ ~ ~ {c:[{x:1}],x:1}',
  );
});

test('updateObjects and renameProperty match identifiers with or without namespace', () => {
  const { files } = apply(
    {
      'data/x/thing/a.json': [
        { type: 'a', old: 1, z: 2 },
        { type: 'minecraft:a' },
        { type: 'b', old: 1 },
      ],
    },
    renameProperty({ in: 'thing', where: { type: 'minecraft:a' }, from: 'old', to: 'new' }),
    updateObjects({
      title: 'Replace',
      in: 'thing',
      where: { type: 'b' },
      update: () => 'replaced',
    }),
  );
  expect(JSON.parse(textOf(files, 'data/x/thing/a.json'))).toEqual([
    { type: 'a', new: 1, z: 2 },
    { type: 'minecraft:a' },
    'replaced',
  ]);
});

test('moveResources moves resources between namespaces', () => {
  const { files } = apply(
    { 'data/minecraft/thing/a/b.json': '{}', 'data/x/thing/a/b.json': '{}' },
    moveResources('thing', { 'minecraft:a/b': 'other:c' }),
  );
  expect([...files.keys()]).toEqual([
    'data/other/thing/c.json',
    'data/x/thing/a/b.json',
    'pack.mcmeta',
  ]);
});

describe('commands stored in data', () => {
  const rename = updateCommands({
    title: 'Rename',
    commands: 'old',
    update: (command) => {
      command.name = 'new';
    },
  });

  test.each([
    [
      'setblock ~ ~ ~ command_block{Command:"old a"}',
      'setblock ~ ~ ~ command_block{Command:"new a"}',
    ],
    [
      'tellraw @a [{"text":"x","clickEvent":{"action":"run_command","value":"/old 1.0"}}]',
      'tellraw @a [{"text":"x","clickEvent":{"action":"run_command","value":"/new 1.0"}}]',
    ],
    [
      'summon pig ~ ~ ~ {CustomName:\'{"text":"x","clickEvent":{"action":"run_command","value":"/old"}}\'}',
      'summon pig ~ ~ ~ {CustomName:\'{"text":"x","clickEvent":{"action":"run_command","value":"/new"}}\'}',
    ],
    [
      'summon a ~ ~ ~ {Command:"summon b ~ ~ ~ {Command:\\"old\\"}"}',
      'summon a ~ ~ ~ {Command:\'summon b ~ ~ ~ {Command:"new"}\'}',
    ],
    [
      'tellraw @a {"clickEvent":{"action":"suggest_command","value":"/old"}}',
      'tellraw @a {"clickEvent":{"action":"suggest_command","value":"/old"}}',
    ],
  ])('%s', (input, expected) => {
    expect(applyToCommand(input, rename).command).toBe(expected);
  });

  test('are found in JSON files', () => {
    const { files } = apply(
      { 'data/x/advancement/a.json': { clickEvent: { action: 'run_command', value: '/old' } } },
      rename,
    );
    expect(textOf(files, 'data/x/advancement/a.json')).toContain('/new');
  });
});
