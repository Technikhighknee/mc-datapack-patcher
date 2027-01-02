import type { DataValue } from '../formats/data.ts';
import type { CommandGrammar } from '../formats/grammar/command-grammar.ts';
import type { PackFormat } from './patch-definition.ts';

/**
 * - `info`: worth knowing, no action required.
 * - `repaired`: a mistake that the datapack already contained was corrected.
 * - `warning`: the datapack may behave differently, so the result should be reviewed.
 * - `unsupported`: something was left unmigrated and needs manual work.
 * - `error`: the migration cannot continue; no output is produced.
 */
export type Severity = 'info' | 'repaired' | 'warning' | 'unsupported' | 'error';

/** Reports findings about the location it was created for. */
export interface Reporter {
  info(message: string): void;
  repaired(message: string): void;
  warning(message: string): void;
  unsupported(message: string): void;
  error(message: string): void;
}

/** A file in a registry directory, e.g. `data/example/recipe/sword.json`. */
export interface ResourceFile {
  /** Path inside the datapack. */
  path: string;
  /** Directory of the registry inside its namespace, e.g. `recipe` or `tags/item`. */
  registry: string;
  /** Resource identifier without file extension, e.g. `example:sword`. */
  id: string;
  /** 0 for the main pack and higher numbers for overlays. Higher layers replace lower ones. */
  layer: number;
}

/**
 * Access to the datapack for custom operations. Paths always use `/`.
 *
 * Only content that is active for the patch's source version is visible: the pack itself plus
 * matching overlay directories.
 */
export interface PatchContext {
  /** The Minecraft versions before and after the patch. */
  readonly versions: { from: string; to: string };
  /** The data pack format of the version that this patch starts from. */
  readonly sourceFormat: PackFormat;
  /** The command grammars of the source and the target version, if they are known. */
  readonly grammars: readonly CommandGrammar[];
  /**
   * Lists files below a registry directory. Without an argument, lists all data files. Files that
   * the game does not read, such as notes, are only included on request.
   */
  resources(registry?: string, options?: { includesUnused?: boolean }): ResourceFile[];
  exists(path: string): boolean;
  readText(path: string): string;
  writeText(path: string, text: string): void;
  /**
   * Parses a JSON file, or reports it and returns undefined if it is malformed. The result is a
   * fresh copy: pass modifications to {@link writeJson}.
   */
  readJson(path: string): DataValue | undefined;
  /** Writes a JSON file. Files whose content did not change keep their exact formatting. */
  writeJson(path: string, value: DataValue): void;
  /** Moves a file. Reports an error if a different file already exists at the destination. */
  move(from: string, to: string): void;
  delete(path: string): void;
  /** Creates a reporter for a file and, optionally, a one-based line. */
  reportAt(path?: string, line?: number): Reporter;
}
