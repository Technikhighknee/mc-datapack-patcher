import { expect, test } from 'vitest';
import { migrateFiles } from '../support/migrate-files.ts';

const PATH = 'data/a/function/f.mcfunction';
const messagesFor = (command: string) =>
  migrateFiles('1.21.1', '1.21.2', { [PATH]: command }).messages;

test.each([
  ['$summon zombie ~ ~ ~ $(nbt)', '`$(nbt)`'],
  ['$give @s stone[$(components)]', '`$(components)`'],
  ['$give @s stone[damage=1,$(components)]', '`$(components)`'],
  ['$tellraw @s $(text)', '`$(text)`'],
  ['$execute as @a run $(command)', 'a complete command'],
  ['$$(command)', 'a complete command'],
])('a macro that inserts unknown data is reported: %s', (command, expected) => {
  const messages = messagesFor(command);
  expect(messages).toHaveLength(1);
  expect(messages[0]).toContain(expected);
});

test.each([
  '$give @s $(item) $(count)',
  '$summon zombie ~ ~$(y) ~ {Health:$(health)}',
  '$data modify storage a:b c set value $(number)',
  '$give @s stone[damage=$(damage)]',
  '$function a:$(name)',
])('a macro that inserts a part of known data is not reported: %s', (command) => {
  expect(messagesFor(command)).toEqual([]);
});
