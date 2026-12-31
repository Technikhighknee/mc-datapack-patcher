import { describe, expect, test } from 'vitest';
import { classifyChanges } from '../../scripts/lib/contribution-scope.ts';
import { parsePackFormat } from '../../scripts/lib/official-versions.ts';
import {
  draftIssue,
  findResolvedIssues,
  transitionMarker,
  withoutIssue,
} from '../../scripts/lib/transition-issues.ts';

describe('contribution scope', () => {
  test('accepts changes in a single patch directory', () => {
    expect(classifyChanges(['patches/a-to-b/patch.ts', 'patches/a-to-b/fixtures/x'])).toEqual({
      kind: 'patch',
      patch: 'a-to-b',
    });
  });

  test('accepts changes outside of patches', () => {
    expect(classifyChanges(['src/a.ts', 'README.md']).kind).toBe('infrastructure');
  });

  test.each([
    [['patches/a-to-b/patch.ts', 'README.md'], /files outside of them: README.md/],
    [['patches/a-to-b/patch.ts', 'patches/b-to-c/patch.ts'], /several patches: a-to-b, b-to-c/],
  ])('rejects %j', (files, problem) => {
    expect(classifyChanges(files)).toMatchObject({
      kind: 'mixed',
      problem: expect.stringMatching(problem),
    });
  });
});

describe('issues for missing transitions', () => {
  const transition = {
    from: { id: '1.0', releaseTime: '2024-01-01T00:00:00Z' },
    to: { id: '1.1', releaseTime: '2024-02-01T00:00:00Z' },
  };
  const draft = draftIssue(transition, {
    repository: 'owner/name',
    patchNotesUrl: 'https://example.com/notes',
    formats: { from: '1', to: '2' },
  });

  test('contain everything a contributor needs', () => {
    expect(draft.title).toBe('Patch needed: 1.0 → 1.1');
    expect(draft.body).toContain('https://example.com/notes');
    expect(draft.body).toContain('https://github.com/owner/name/blob/main/CONTRIBUTING.md');
    expect(draft.body).toContain('patches/1.0-to-1.1/');
  });

  test('are created only once', () => {
    expect(withoutIssue([transition], [])).toEqual([transition]);
    expect(withoutIssue([transition], ['edited', draft.body])).toEqual([]);
    expect(draft.body).toContain(transitionMarker(transition));
  });

  test('are resolved once the transition is no longer missing', () => {
    const issues = [
      { number: 1, state: 'open', body: draft.body },
      { number: 2, state: 'closed', body: draft.body },
      { number: 3, state: 'open', body: 'Another topic' },
    ];
    expect(findResolvedIssues(issues, [transition])).toEqual([]);
    expect(findResolvedIssues(issues, []).map((issue) => issue.number)).toEqual([1]);
  });
});

test('reads pack formats of old and new server versions', () => {
  expect(parsePackFormat({ pack_version: 4 })).toBe(4);
  expect(parsePackFormat({ pack_version: { data: 48 } })).toBe(48);
  expect(parsePackFormat({ pack_version: { data_major: 94, data_minor: 1 } })).toEqual([94, 1]);
});
