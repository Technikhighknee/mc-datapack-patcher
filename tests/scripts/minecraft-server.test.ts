import { expect, test } from 'vitest';
import { findProblems, readLists } from '../../scripts/lib/minecraft-server.ts';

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

test('the names of objectives and others are read in the formats of all versions', () => {
  const old = [
    '[12:00:00] [Server thread/INFO]: There are 2 objectives: [b], [One, two]',
    '[12:00:00] [Server thread/INFO]: There are 2 tracked entities: #y, #x',
  ];
  const current = [
    '[12:00:00] [Server thread/INFO]: There are 2 objective(s): [b], [One, two]\r',
    '[12:00:00] [Server thread/INFO]: There are 2 tracked entity/entities: #x, #y',
  ];
  const names = {
    objectives: ['[One, two]', '[b]'],
    'score holders': ['#x', '#y'],
    teams: [],
    'boss bars': [],
  };
  expect(readLists(old.join('\n'))).toEqual(names);
  expect(readLists(current.join('\n'))).toEqual(names);
});
