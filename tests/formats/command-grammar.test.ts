import { describe, expect, test } from 'vitest';
import { parseCommandLine } from '../../src/formats/command.ts';
import { grammarOf } from '../../src/formats/grammar/command-grammars.ts';

const commandsOf = (line: string, version = '1.20.4') =>
  parseCommandLine(line, [grammarOf(version)!]).commands.map((command) => command.toString());

describe('command boundaries', () => {
  test.each([
    [
      'execute if score run gate matches 1 run say hi',
      ['execute if score run gate matches 1 run', 'say hi'],
    ],
    [
      'execute store result score run run run time query day',
      ['execute store result score run run run', 'time query day'],
    ],
    [
      'execute as @a run return run function a:run',
      ['execute as @a run', 'return run', 'function a:run'],
    ],
    ['scoreboard players set run run 1', ['scoreboard players set run run 1']],
    ['say execute as @a run kill @s', ['say execute as @a run kill @s']],
    [
      '$execute if score $(run) run matches 1 run say $(text)',
      ['execute if score $(run) run matches 1 run', 'say $(text)'],
    ],
  ])('%s', (line, expected) => {
    expect(commandsOf(line)).toEqual(expected);
  });

  test('an unknown command is still split at the right `run`', () => {
    expect(commandsOf('execute if modded run gate run give @s modded:x{a:1}[')).toEqual([
      'execute if modded run gate run',
      'give @s modded:x{a:1}[',
    ]);
  });
});

test('arguments know their official parser', () => {
  const [give] = parseCommandLine('give @a[name="a b"] stick{a:"b c"} 2', [
    grammarOf('1.20.4')!,
  ]).commands;
  expect(give!.args).toEqual(['@a[name="a b"]', 'stick{a:"b c"}', '2']);
  expect(give!.parsers).toEqual(['minecraft:entity', 'minecraft:item_stack', 'brigadier:integer']);
});

describe('validity depends on the version', () => {
  test.each([
    ['particle dust 1 0 0 1 ~ ~ ~', '1.20.4', true],
    ['particle dust 1 0 0 1 ~ ~ ~', '1.20.5', false],
    ['particle dust{color:[1,0,0],scale:1} ~ ~ ~', '1.20.5', true],
    ['execute if items entity @s container.* stick run say a', '26.4.1', true],
    ['gamerule spawnChunkRadius 2', '1.21.8', true],
    ['gamerule spawnChunkRadius 2', '1.21.9', false],
    ['$tp @s $(position)', '1.21.9', true],
    ['$give @s stick $(count) extra', '1.21.9', false],
    ['give @s stick 0', '1.20.4', false],
    ['give @s stick{a:1', '1.20.4', false],
    ['function a:b with storage', '1.20.4', false],
  ])('%s in %s: %s', (line, version, isValid) => {
    const error = grammarOf(version)!.findError(line.replace(/^\$/, ''));
    expect(error === undefined).toBe(isValid);
  });
});
