import type { PatchCollection } from './patch-collection.ts';

/** A stable Minecraft release as listed in Mojang's version manifest. */
export interface Release {
  id: string;
  /** ISO 8601 */
  releaseTime: string;
}

export interface Transition {
  from: Release;
  to: Release;
}

/** Checks the patches against the official release order. Releases are sorted oldest first. */
export function findReleaseProblems(
  patches: PatchCollection,
  releases: readonly Release[],
): string[] {
  const order = new Map(releases.map((release, index) => [release.id, index]));
  return patches.patches.flatMap(({ id, from, to }) => {
    const unknown = [from, to].filter((version) => !order.has(version));
    if (unknown.length > 0) {
      return unknown.map((version) => `${id}: ${version} is not a stable Minecraft release`);
    }
    const start = order.get(from)!;
    const end = order.get(to)!;
    if (end <= start)
      return [`${id}: only upgrades are supported, but ${to} is older than ${from}`];
    if (end === start + 1) return [];
    const skipped = releases.slice(start + 1, end).map((release) => release.id);
    return [`${id}: a patch must cover consecutive releases, but this skips ${skipped.join(', ')}`];
  });
}

/** All transitions between consecutive releases that have no patch, oldest first. */
export function findMissingTransitions(
  patches: PatchCollection,
  releases: readonly Release[],
): Transition[] {
  return releases.slice(1).flatMap((to, index) => {
    const from = releases[index]!;
    return patches.findPath(from.id, to.id) ? [] : [{ from, to }];
  });
}

/**
 * The missing transitions after the first supported version. These are the gaps that keep users
 * from reaching the latest release.
 */
export function findGapsToLatest(
  patches: PatchCollection,
  releases: readonly Release[],
): Transition[] {
  const first = releases.findIndex((release) => patches.sourceVersions.includes(release.id));
  return first < 0 ? [] : findMissingTransitions(patches, releases.slice(first));
}
