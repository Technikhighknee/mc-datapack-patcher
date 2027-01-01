import { expect, test } from 'vitest';
import { migrateFiles } from '../support/migrate-files.ts';

const PATH = 'data/a/loot_table/stick.json';
const lootTable = (level: number, weight: number) => ({
  type: 'minecraft:generic',
  pools: [
    {
      rolls: 1,
      entries: [
        {
          type: 'minecraft:item',
          name: 'minecraft:stick',
          weight,
          functions: [
            {
              function: 'minecraft:set_components',
              components: {
                'minecraft:enchantments': { levels: { 'minecraft:protection': level } },
              },
            },
          ],
        },
      ],
    },
  ],
});

test('numbers that the game accepts are not reported', () => {
  const { messages } = migrateFiles('1.21.1', '1.21.2', { [PATH]: lootTable(1, 0) });
  expect(messages).toEqual([]);
});

test('numbers outside of the limits of the source version are reported', () => {
  const { messages } = migrateFiles('1.21.1', '1.21.2', { [PATH]: lootTable(256, 1) });
  expect(messages.join('\n')).toContain('must be between 0 and 255');
});
