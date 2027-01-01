import { expect, test } from 'vitest';
import { findProblems } from '../../scripts/lib/minecraft-server.ts';

const START =
  '[10:00:00] [Worker-Main-4/WARN]: Found validation problems in loot data: {a:b}.pools[0]:';
const HARMLESS = '    [Warning] Condition is always false in context [minecraft:this_entity]';

test('conditions that are never true are no problem', () => {
  expect(findProblems([START, '    .entries[0].modifier:', HARMLESS].join('\n'))).toEqual([]);
});

test('other findings in the same message still count', () => {
  const other = '    Parameters [minecraft:tool] are not provided in this context';
  expect(findProblems([START, HARMLESS, other].join('\n'))).toHaveLength(1);
  expect(findProblems([START, '    .entries[0].modifier:'].join('\n'))).toHaveLength(1);
  expect(findProblems(START)).toHaveLength(1);
});
