import type {
  Compatibility,
  PackFormat,
  PatchDefinition,
} from '../../patch-api/patch-definition.ts';
import {
  formatPackFormat,
  includesFormat,
  isSameFormat,
  type PackMetadata,
} from '../pack-metadata.ts';
import { findPatchProblems } from './validate-patch.ts';

/** A patch definition together with the transition named by its directory. */
export interface Patch extends PatchDefinition {
  /** The name of the patch directory, e.g. `1.20.6-to-1.21`. */
  id: string;
  from: string;
  to: string;
}

export class InvalidPatchCollectionError extends Error {
  override name = 'InvalidPatchCollectionError';
  readonly problems: string[];

  constructor(problems: string[]) {
    super(
      `The patch collection is invalid:\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
    );
    this.problems = problems;
  }
}

/** All registered patches. Together they form the only migration path between versions. */
export class PatchCollection {
  /** In migration order. */
  readonly patches: readonly Patch[];
  private readonly bySource: ReadonlyMap<string, Patch>;

  private constructor(patches: Patch[]) {
    this.bySource = new Map(patches.map((patch) => [patch.from, patch]));
    this.patches = sortChains(patches, this.bySource);
  }

  /**
   * Creates the collection from patch directories.
   *
   * @param definitions Directory names mapped to the default export of their `patch.ts`.
   */
  static fromDirectories(definitions: Record<string, unknown>): PatchCollection {
    const problems: string[] = [];
    const patches: Patch[] = [];
    for (const [id, definition] of Object.entries(definitions)) {
      const transition = parseTransition(id);
      if (!transition) {
        problems.push(`${id}: the directory must be named "<source>-to-<target>"`);
        continue;
      }
      const patchProblems = findPatchProblems(definition);
      problems.push(...patchProblems.map((problem) => `${id}: ${problem}`));
      if (patchProblems.length === 0) {
        patches.push({ ...(definition as PatchDefinition), id, ...transition });
      }
    }
    problems.push(...findCollectionProblems(patches));
    if (problems.length > 0) throw new InvalidPatchCollectionError(problems);
    return new PatchCollection(patches);
  }

  /** Every version that is the start or end of a patch, in migration order. */
  get versions(): string[] {
    return [...new Set(this.patches.flatMap((patch) => [patch.from, patch.to]))];
  }

  /** Versions that can be upgraded, in migration order. */
  get sourceVersions(): string[] {
    return this.patches.map((patch) => patch.from);
  }

  /** Versions that can be reached from a version, nearest first. */
  targetsFrom(version: string): string[] {
    return this.chainFrom(version).map((patch) => patch.to);
  }

  /** The patches to apply in order, or undefined if there is no complete path. */
  findPath(from: string, to: string): Patch[] | undefined {
    const chain = this.chainFrom(from);
    const end = chain.findIndex((patch) => patch.to === to);
    return end < 0 ? undefined : chain.slice(0, end + 1);
  }

  packFormatOf(version: string): PackFormat | undefined {
    return (
      this.bySource.get(version)?.packFormat.from ??
      this.patches.find((patch) => patch.to === version)?.packFormat.to
    );
  }

  /** Source versions a datapack may have been made for, judging by its metadata. */
  findSourceCandidates(metadata: PackMetadata): string[] {
    return this.sourceVersions.filter((version) => {
      const format = this.packFormatOf(version)!;
      return metadata.mainFormat === undefined
        ? includesFormat(metadata.range, format)
        : isSameFormat(metadata.mainFormat, format);
    });
  }

  private chainFrom(version: string): Patch[] {
    const chain: Patch[] = [];
    let patch = this.bySource.get(version);
    while (patch) {
      chain.push(patch);
      patch = this.bySource.get(patch.to);
    }
    return chain;
  }
}

/** A path is only as compatible as its weakest patch. */
export function pathCompatibility(path: readonly Patch[]): Compatibility {
  return path.every((patch) => patch.compatibility === 'verified') ? 'verified' : 'partial';
}

export function parseTransition(id: string): { from: string; to: string } | undefined {
  const match = /^([a-z0-9._-]+)-to-([a-z0-9._-]+)$/.exec(id);
  return match ? { from: match[1]!, to: match[2]! } : undefined;
}

function findCollectionProblems(patches: Patch[]): string[] {
  const problems = [
    ...findDuplicates(patches, (patch) => patch.from, 'start at'),
    ...findDuplicates(patches, (patch) => patch.to, 'lead to'),
  ];
  const bySource = new Map(patches.map((patch) => [patch.from, patch]));
  for (const patch of patches) {
    const next = bySource.get(patch.to);
    if (next && !isSameFormat(patch.packFormat.to, next.packFormat.from)) {
      problems.push(
        `${patch.id} and ${next.id} disagree about the pack format of ${patch.to}: ` +
          `${formatPackFormat(patch.packFormat.to)} and ${formatPackFormat(next.packFormat.from)}`,
      );
    }
    if (isCyclic(patch, bySource)) problems.push(`${patch.id}: the migration path is circular`);
  }
  return problems;
}

function findDuplicates(patches: Patch[], key: (patch: Patch) => string, verb: string): string[] {
  return [...Map.groupBy(patches, key)]
    .filter(([, group]) => group.length > 1)
    .map(
      ([version, group]) =>
        `conflicting patches ${verb} ${version}: ${group.map((patch) => patch.id).join(', ')}`,
    );
}

function isCyclic(start: Patch, bySource: Map<string, Patch>): boolean {
  const visited = new Set<string>();
  let patch: Patch | undefined = start;
  while (patch) {
    if (visited.has(patch.id)) return true;
    visited.add(patch.id);
    patch = bySource.get(patch.to);
  }
  return false;
}

/** Orders patches along their chains. Separate chains are ordered by pack format. */
function sortChains(patches: Patch[], bySource: ReadonlyMap<string, Patch>): Patch[] {
  const targets = new Set(patches.map((patch) => patch.to));
  const starts = patches
    .filter((patch) => !targets.has(patch.from))
    .sort((left, right) => majorFormat(left) - majorFormat(right) || (left.id < right.id ? -1 : 1));
  return starts.flatMap((start) => {
    const chain: Patch[] = [];
    for (let patch: Patch | undefined = start; patch; patch = bySource.get(patch.to)) {
      chain.push(patch);
    }
    return chain;
  });
}

function majorFormat(patch: Patch): number {
  const format = patch.packFormat.from;
  return typeof format === 'number' ? format : format[0];
}
