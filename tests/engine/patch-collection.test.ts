import { describe, expect, test } from 'vitest';
import { PatchCollection } from '../../src/engine/index.ts';
import { parsePackMetadata } from '../../src/engine/pack-metadata.ts';
import {
  findGapsToLatest,
  findMissingTransitions,
  findReleaseProblems,
} from '../../src/engine/patches/coverage.ts';
import { testPatch } from '../helpers.ts';

const collection = PatchCollection.fromDirectories({
  '1.21-to-1.21.1': testPatch(48, 48),
  '26.1-to-26.2': testPatch([101, 1], [107, 1]),
  '1.20.6-to-1.21': testPatch(41, 48),
});
const releases = ['1.20.5', '1.20.6', '1.21', '1.21.1', '26.1', '26.2'].map((id, index) => ({
  id,
  releaseTime: `2024-01-0${index + 1}T00:00:00Z`,
}));

describe('migration paths', () => {
  test('orders patches by their chain, not by their name', () => {
    expect(collection.patches.map((patch) => patch.id)).toEqual([
      '1.20.6-to-1.21',
      '1.21-to-1.21.1',
      '26.1-to-26.2',
    ]);
  });

  test('composes consecutive patches', () => {
    expect(collection.findPath('1.20.6', '1.21.1')?.map((patch) => patch.id)).toEqual([
      '1.20.6-to-1.21',
      '1.21-to-1.21.1',
    ]);
    expect(collection.targetsFrom('1.20.6')).toEqual(['1.21', '1.21.1']);
  });

  test.each([
    ['a gap', '1.20.6', '26.2'],
    ['a downgrade', '1.21.1', '1.21'],
    ['the same version', '1.21', '1.21'],
    ['an unknown version', '1.12', '1.21'],
  ])('offers no path across %s', (_, from, to) => {
    expect(collection.findPath(from, to)).toBeUndefined();
  });

  test('finds all versions that match the declared format', () => {
    const candidates = (pack: object) =>
      collection.findSourceCandidates(parsePackMetadata({ pack: { ...pack } }));
    expect(candidates({ pack_format: 41 })).toEqual(['1.20.6']);
    expect(candidates({ pack_format: 4 })).toEqual([]);
    expect(candidates({ min_format: 41, max_format: 48 })).toEqual(['1.20.6', '1.21']);
  });
});

describe('invalid collections', () => {
  const problemsOf = (definitions: Record<string, unknown>) => () =>
    PatchCollection.fromDirectories(definitions);

  test.each<[string, Record<string, unknown>, RegExp]>([
    [
      'two patches for one source',
      { 'a-to-b': testPatch(1, 1), 'a-to-c': testPatch(1, 1) },
      /start at a/,
    ],
    [
      'two patches for one target',
      { 'a-to-c': testPatch(1, 1), 'b-to-c': testPatch(1, 1) },
      /lead to c/,
    ],
    [
      'disagreeing formats',
      { 'a-to-b': testPatch(1, 2), 'b-to-c': testPatch(3, 4) },
      /disagree about the pack format of b/,
    ],
    ['cycles', { 'a-to-b': testPatch(1, 1), 'b-to-a': testPatch(1, 1) }, /circular/],
    ['a decreasing format', { 'a-to-b': testPatch(2, 1) }, /must not decrease/],
    ['a wrong directory name', { 'a..b': testPatch(1, 1) }, /must be named/],
    ['a missing export', { 'a-to-b': undefined }, /default export/],
    ['missing sources', { 'a-to-b': { ...testPatch(1, 1), sources: [] } }, /authoritative source/],
    ['missing evidence', { 'a-to-b': { ...testPatch(1, 1), evidence: '' } }, /evidence/],
    ['placeholders', { 'a-to-b': { ...testPatch(1, 1), summary: 'TODO: Describe' } }, /TODO/],
    [
      'undocumented limits',
      { 'a-to-b': { ...testPatch(1, 1), compatibility: 'partial' } },
      /limitations/,
    ],
  ])('rejects %s', (_, definitions, problem) => {
    expect(problemsOf(definitions)).toThrow(problem);
  });
});

describe('coverage', () => {
  test('lists missing transitions and gaps after the first supported version', () => {
    const ids = (transitions: ReturnType<typeof findMissingTransitions>) =>
      transitions.map(({ from, to }) => `${from.id}-${to.id}`);
    expect(ids(findMissingTransitions(collection, releases))).toEqual([
      '1.20.5-1.20.6',
      '1.21.1-26.1',
    ]);
    expect(ids(findGapsToLatest(collection, releases))).toEqual(['1.21.1-26.1']);
  });

  test('requires consecutive official releases in forward direction', () => {
    const problems = (id: string) =>
      findReleaseProblems(PatchCollection.fromDirectories({ [id]: testPatch(1, 1) }), releases);
    expect(problems('1.21-to-1.21.1')).toEqual([]);
    expect(problems('1.20.6-to-1.21.1')[0]).toMatch(/skips 1.21$/);
    expect(problems('1.21-to-1.20.6')[0]).toMatch(/only upgrades/);
    expect(problems('1.21-to-1.21.99')[0]).toMatch(/not a stable Minecraft release/);
  });
});
