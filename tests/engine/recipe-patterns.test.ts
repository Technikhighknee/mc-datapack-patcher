import { describe, expect, test } from 'vitest';
import { migrateFiles } from '../support/migrate-files.ts';

const PATH = 'data/a/recipe/lamp.json';

/** Since 26.3, such a recipe prevents the world from loading. Before, the game skipped it. */
describe('shaped recipes that the game cannot read', () => {
  const migrate = (pattern: string[], key: Record<string, string>) =>
    migrateFiles('26.2', '26.3', {
      [PATH]: {
        type: 'minecraft:crafting_shaped',
        pattern,
        key,
        result: { id: 'minecraft:lantern' },
      },
    });

  test.each([
    ['rows of different width', ['##', '#'], { '#': 'minecraft:stone' }, 'same width'],
    ['an undefined symbol', ['#x'], { '#': 'minecraft:stone' }, '`x` is missing in `key`'],
    ['an unused key', ['#'], { '#': 'minecraft:stone', x: 'minecraft:dirt' }, '`x` of `key`'],
  ])('%s', (_, pattern, key, message) => {
    const { text, messages } = migrate(pattern, key as Record<string, string>);
    expect(text(PATH)).toBeUndefined();
    expect(messages.join('\n')).toContain(message);
  });

  test('a valid pattern with spaces is kept', () => {
    const { text, messages } = migrate(['# ', ' #'], { '#': 'minecraft:stone' });
    expect(text(PATH)).toBeDefined();
    expect(messages).toEqual([]);
  });
});
