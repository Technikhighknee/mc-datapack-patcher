import { describe, expect, test } from 'vitest';
import { migrateFiles } from '../support/migrate-files.ts';

const IMPOSSIBLE = { criteria: { a: { trigger: 'minecraft:impossible' } } };
const PATH = 'data/a/function/x.mcfunction';
const GENERATED = 'data/datapack_patcher/function/a/x_1.mcfunction';

describe('since 26.4, commands look up advancements, recipes and structures', () => {
  const migrate = (command: string) =>
    migrateFiles('26.3', '26.4', {
      [PATH]: `say before\n${command}`,
      'data/a/advancement/known.json': IMPOSSIBLE,
      'data/a/advancement/orphan.json': { ...IMPOSSIBLE, parent: 'other:root' },
    });

  test.each([
    'advancement grant @s only a:known',
    'advancement grant @s only minecraft:story/root',
    'recipe give @s minecraft:bread',
    'place structure minecraft:village_plains',
    'execute if entity @s[advancements={a:missing=true}] run say a',
  ])('%s stays', (command) => {
    const { text, messages } = migrate(command);
    expect(text(PATH)).toBe(`say before\n${command}`);
    expect(messages.filter((message) => message.startsWith('repaired'))).toEqual([]);
  });

  test.each([
    'advancement grant @s only a:missing',
    'execute as @a run recipe give @s a:missing',
    'locate structure #a:missing',
    'place jigsaw a:missing b 1 ~ ~ ~',
  ])('%s always failed and becomes a comment', (command) => {
    const { text, messages } = migrate(command);
    expect(text(PATH)).toBe(`say before\n# ${command}`);
    expect(messages).toContainEqual(expect.stringMatching(/^repaired: .*always failed/));
  });

  test.each(['execute store success score a b run ', 'return run '])(
    'a failure after `%s` is kept',
    (start) => {
      const { text } = migrate(`${start}recipe give @s a:missing`);
      expect(text(PATH)).toBe(`say before\n${start}function datapack_patcher:a/x_1`);
      expect(text(GENERATED)).toContain('return fail');
    },
  );

  test.each(['other:thing', 'a:orphan'])('a command works again if %s is available', (id) => {
    const { text } = migrate(`execute as @a run advancement grant @s only ${id}`);
    expect(text(PATH)).toBe('say before\nexecute as @a run function datapack_patcher:a/x_1');
    expect(text(GENERATED)).toBe(`return run advancement grant @s only ${id}\n`);
  });

  test('commands that need the same parent move together', () => {
    const grants = (id: string) =>
      `execute if score a b matches 1 run advancement grant @s only ${id}`;
    const { text, messages } = migrateFiles('26.3', '26.4', {
      [PATH]: [
        'say 1',
        grants('a:child'),
        '# Comments stay.',
        grants('a:orphan'),
        'say 2',
        grants('a:child'),
      ].join('\r\n'),
      'data/a/advancement/orphan.json': { ...IMPOSSIBLE, parent: 'other:root' },
      'data/a/advancement/child.json': { ...IMPOSSIBLE, parent: 'a:orphan' },
    });
    expect(text(PATH)).toBe(
      [
        'say 1',
        'function datapack_patcher:a/x_1',
        '# Comments stay.',
        'say 2',
        'execute if score a b matches 1 run function datapack_patcher:a/x_2',
      ].join('\r\n'),
    );
    expect(text(GENERATED)).toBe(`${grants('a:child')}\n${grants('a:orphan')}\n`);
    expect(messages.filter((message) => message.startsWith('repaired'))).toHaveLength(2);
  });

  test('macros keep their arguments', () => {
    const { text } = migrate('$advancement grant $(who) only other:thing');
    expect(text(PATH)).toBe('say before\n$function datapack_patcher:a/x_1 {who:"$(who)"}');
    expect(text(GENERATED)).toBe('$return run advancement grant $(who) only other:thing\n');
  });
});

describe('commands that the source version already rejects', () => {
  const messagesOf = (command: string) =>
    migrateFiles('1.21.1', '1.21.2', { [PATH]: command }).messages.join('\n');

  test.each([
    ['give @s lucky:block', 'the item `lucky:block` does not exist'],
    ['setblock ~ ~ ~ lucky:block', 'the block `lucky:block` does not exist'],
    ['kill @e[type=other:mob]', 'the entity `other:mob` does not exist'],
    ['effect give @s minecraft:fly', 'the mob effect `minecraft:fly` does not exist'],
  ])('%s', (command, message) => {
    expect(messagesOf(command)).toContain(message);
  });

  test.each(['kill @e[type=#other:mobs]', 'clear @s #other:items'])('%s is valid', (command) => {
    expect(messagesOf(command)).not.toContain('already rejects');
  });
});

test('functions load although a file that they use is disabled', () => {
  const { text, json } = migrateFiles('26.2', '26.3', {
    [PATH]: 'item modify entity @s weapon a:broken\nitem modify entity @s weapon a:broken',
    'data/a/item_modifier/broken.json': { function: 'minecraft:unknown' },
  });
  expect(text(PATH)).not.toContain('#');
  expect(json('data/a/item_modifier/broken.json')).toMatchObject({ type: 'minecraft:set_count' });
  expect(text('data/a/item_modifier/broken.json.disabled')).toBeDefined();
});

test('files that an overlay replaces or that the version ignores are not checked', () => {
  const pack = { pack_format: 48, description: '' };
  const overlays = { entries: [{ directory: 'new', formats: [48, 57] }] };
  const { messages } = migrateFiles('1.21.1', '1.21.2', {
    'pack.mcmeta': { pack, overlays },
    [PATH]: 'give @s other:item',
    [`new/${PATH}`]: 'give @s stone',
    'data/a/functions/x.mcfunction': 'give @s other:item',
  });
  expect(messages.join('\n')).not.toContain('already rejects');
});

// Not a fixture, because the server of 1.21.1 complains about these selectors in its log.
test.each([
  ['{"selector":"@e[unknown=1]"}', '{"text":""}'],
  [
    '["a",{"selector":"@e[limit=0]","separator":", ","color":"red"}]',
    '["a",{"color":"red","text":""}]',
  ],
  ['{"selector":"@e[limit=3]"}', '{"selector":"@e[limit=3]"}'],
  ['{"selector":"Steve"}', '{"selector":"Steve"}'],
])('invalid selectors in text showed nothing: %s', (before, after) => {
  const { text } = migrateFiles('1.21.1', '1.21.2', { [PATH]: `tellraw @a ${before}` });
  expect(text(PATH)).toBe(`tellraw @a ${after}`);
});

test('items in text lose data that the game could not read', () => {
  const path = 'data/a/functions/x.mcfunction';
  const textWith = (contents: unknown) =>
    `tellraw @a ${JSON.stringify({ text: 'a', hoverEvent: { action: 'show_item', contents } })}`;
  const { text } = migrateFiles('1.20.2', '1.20.3', {
    [path]: [
      textWith({ id: 'minecraft:stone', tag: '{broken' }),
      textWith({ id: 'minecraft:stone', tag: '{Damage:1}' }),
    ].join('\n'),
  });
  expect(text(path)).toBe(
    [
      textWith({ id: 'minecraft:stone' }),
      textWith({ id: 'minecraft:stone', tag: '{Damage:1}' }),
    ].join('\n'),
  );
});
