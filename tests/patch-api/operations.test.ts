import { describe, expect, test } from 'vitest';
import { migrateDatapack } from '../../src/engine/index.ts';
import {
  moveResources,
  type Operation,
  renameProperty,
  updateCommands,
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
