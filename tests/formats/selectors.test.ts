import { describe, expect, test } from 'vitest';
import { grammarOf } from '../../src/formats/grammar/command-grammars.ts';
import { findSelectorError, selectorRulesOf } from '../../src/minecraft/selectors.ts';

/** All of these were measured on the official servers. */
describe('selectors', () => {
  const isValid = (selector: string, version = '1.21.1') =>
    findSelectorError(selector, selectorRulesOf(version)) === undefined;

  test.each([
    '@s',
    '@e[]',
    '@e[ type = pig , limit = 1 ]',
    '@e[type=pig,]',
    '@e[type=#skeletons,type=!skeleton]',
    '@e[gamemode=!creative,gamemode=!survival]',
    '@e[tag=a,tag=b,tag=!]',
    '@e[y_rotation=170..-170]',
    '@e[scores={a=1..,b=..2}]',
    '@a[advancements={a:b={c=true},d:e=false}]',
    '@e[name="a b"]',
    '@e[nbt=!{a:[1,2]},nbt={b:1}]',
  ])('%s is valid', (selector) => {
    expect(isValid(selector)).toBe(true);
  });

  test.each([
    '@q',
    '@e[foo=1]',
    '@e[limit=0]',
    '@s[limit=1]',
    '@e[distance=5..3]',
    '@e[distance=-1]',
    '@e[x=~1]',
    '@e[sort=first]',
    '@e[gamemode=creative,gamemode=survival]',
    '@e[type=pig,type=!cow]',
    '@e[scores={a=1},scores={b=1}]',
    '@e[tag=a:b]',
    '@e[type="pig"]',
    '@e[nbt={a:1]',
  ])('%s is invalid', (selector) => {
    expect(isValid(selector)).toBe(false);
  });

  test.each([
    ['@n', '1.20.6', false],
    ['@n', '1.21', true],
    ['@e[team=!a,team=b]', '26.1.2', true],
    ['@e[team=!a,team=b]', '26.2', false],
    ['@e[type=!skeleton,type=#skeletons]', '26.1.2', false],
    ['@e[type=!skeleton,type=#skeletons]', '26.2', true],
    ['@a[type=player]', '26.1.2', false],
    ['@a[type=player]', '26.2', true],
  ])('%s in %s', (selector, version, expected) => {
    expect(isValid(selector, version)).toBe(expected);
  });
});

test.each(['1.21.1', '26.4.1'])('arguments limit who can be selected in %s', (version) => {
  const isValid = (command: string) => grammarOf(version)!.findError(command) === undefined;
  expect(isValid('give @e[type=player] stone')).toBe(true);
  expect(isValid('give @e[gamemode=creative] stone')).toBe(true);
  expect(isValid('give @e stone')).toBe(false);
  expect(isValid('data get entity @e[limit=1]')).toBe(true);
  expect(isValid('data get entity @a')).toBe(false);
  expect(isValid('data get entity *')).toBe(false);
});

test('a placeholder can insert several words', () => {
  const isValid = (command: string) => grammarOf('1.21.1')!.findError(command) === undefined;
  expect(isValid('execute $(target) at @s run say hi')).toBe(true);
  expect(isValid('execute store result score $(score) run seed')).toBe(true);
});
