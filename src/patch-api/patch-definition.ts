import type { PatchContext } from './patch-context.ts';

/** A data pack format: a plain number, or `[major, minor]` since Minecraft 1.21.9. */
export type PackFormat = number | readonly [major: number, minor: number];

/**
 * - `verified`: every documented breaking change is migrated or explicitly reported to the user.
 * - `partial`: some documented breaking changes are neither migrated nor reported. They must be
 *   listed in `limitations`.
 */
export type Compatibility = 'verified' | 'partial';

export interface Source {
  title: string;
  url: string;
}

/** One reusable transformation step. Create operations with the functions of the patch API. */
export interface Operation {
  /** Shown in the generated documentation, e.g. "Rename `recipes` to `recipe`". */
  title: string;
  /** The titles of the single changes, if the operation applies several. */
  changes?: readonly string[];
  /** The names of the types that it changes, which the source version has to know. */
  types?: readonly string[];
  apply(context: PatchContext): void;
}

export interface PatchDefinition {
  /** One sentence describing the transition. */
  summary: string;
  /** The data pack formats of the two versions. `pack.mcmeta` is updated automatically. */
  packFormat: { from: PackFormat; to: PackFormat };
  compatibility: Compatibility;
  /** Authoritative descriptions of the changes, preferably published by Mojang. */
  sources: Source[];
  /** What this patch does not migrate, written for datapack authors. */
  limitations: string[];
  /** Applied in order. */
  operations: Operation[];
  /** For transitions without changes: how it was verified that nothing has to change. */
  evidence?: string;
}

/** What a patch does, one entry per change. */
export function describeChanges({ operations }: Pick<PatchDefinition, 'operations'>): string[] {
  return operations.flatMap(({ title, changes }) => changes ?? [title]);
}

/** Defines a patch that transforms datapacks. */
export function definePatch(definition: Omit<PatchDefinition, 'evidence'>): PatchDefinition {
  return definition;
}

/** Defines a transition that was verified not to require any datapack changes. */
export function defineUnchangedTransition(
  definition: Pick<PatchDefinition, 'summary' | 'packFormat' | 'sources'> & {
    evidence: string;
    limitations?: string[];
  },
): PatchDefinition {
  return { limitations: [], ...definition, compatibility: 'verified', operations: [] };
}
