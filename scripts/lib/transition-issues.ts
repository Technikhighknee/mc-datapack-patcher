import type { Transition } from '../../src/engine/patches/coverage.ts';

export interface IssueDraft {
  title: string;
  body: string;
}

const REPOSITORY_FILE = (repository: string, path: string) =>
  `https://github.com/${repository}/blob/main/${path}`;

/** Identifies the transition of an issue even if somebody edits its title. */
export function transitionMarker({ from, to }: Transition): string {
  return `<!-- missing-transition: ${from.id}-to-${to.id} -->`;
}

/**
 * Selects transitions without an issue. Closed issues count as well, so an issue that was closed
 * on purpose is not created again.
 */
export function withoutIssue(
  transitions: readonly Transition[],
  existingBodies: readonly string[],
): Transition[] {
  return transitions.filter(
    (transition) => !existingBodies.some((body) => body.includes(transitionMarker(transition))),
  );
}

export interface TransitionIssue {
  number: number;
  state: string;
  body: string | null;
}

/** Selects open issues whose transition is no longer missing. */
export function findResolvedIssues<Issue extends TransitionIssue>(
  issues: readonly Issue[],
  missing: readonly Transition[],
): Issue[] {
  const markers = missing.map(transitionMarker);
  return issues.filter(
    ({ state, body }) =>
      state === 'open' &&
      body?.includes('<!-- missing-transition: ') &&
      !markers.some((marker) => body.includes(marker)),
  );
}

export function draftIssue(
  transition: Transition,
  details: { repository: string; patchNotesUrl: string; formats: { from: string; to: string } },
): IssueDraft {
  const { from, to } = transition;
  const { repository, patchNotesUrl, formats } = details;
  const id = `${from.id}-to-${to.id}`;
  const formatNote =
    formats.from === formats.to
      ? 'The pack format did not change. This does not prove that datapacks are compatible.'
      : 'The pack format changed, so datapacks have to be adapted.';
  return {
    title: `Patch needed: ${from.id} → ${to.id}`,
    body: `${transitionMarker(transition)}
There is no patch that upgrades datapacks from **${from.id}** to **${to.id}**. Until one exists, no upgrade can pass this version.

| | Version | Released | Data pack format |
| --- | --- | --- | --- |
| Source | ${from.id} | ${from.releaseTime.slice(0, 10)} | ${formats.from} |
| Target | ${to.id} | ${to.releaseTime.slice(0, 10)} | ${formats.to} |

${formatNote}

**Official information**

- [Patch notes for ${to.id}](${patchNotesUrl}) (Mojang)
- [Version manifest](https://piston-meta.mojang.com/mc/game/version_manifest_v2.json) (Mojang)
- [Java Edition ${to.id}](https://minecraft.wiki/w/Java_Edition_${to.id}) (Minecraft Wiki)

**What to contribute**

Create \`patches/${id}/\` with metadata, transformations and before-and-after fixtures. No other file has to change. Start with:

\`\`\`sh
npm run patch:new -- ${from.id}
npm run patch:test ${id}
\`\`\`

If nothing relevant changed, contribute an unchanged transition that states how you verified it.

- [Contribution guide](${REPOSITORY_FILE(repository, 'CONTRIBUTING.md')})
- [Prompt for AI agents](${REPOSITORY_FILE(repository, 'docs/ai-patch-prompt.md')})
`,
  };
}
