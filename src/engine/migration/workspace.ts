import { cloneData, type DataValue } from '../../formats/data.ts';
import type { CommandGrammar } from '../../formats/grammar/command-grammar.ts';
import { detectIndent, type JsonDocument, parseJson, stringifyJson } from '../../formats/json.ts';
import { DataSyntaxError } from '../../formats/text-scanner.ts';
import type { PatchContext, Reporter, ResourceFile } from '../../patch-api/patch-context.ts';
import type { PackFormat } from '../../patch-api/patch-definition.ts';
import type { DatapackFiles } from '../datapack-files.ts';
import { isSameContent } from './changes.ts';
import type { DiagnosticLog } from './diagnostics.ts';

interface WorkingFile {
  content: Uint8Array;
  /** The path of this file before the patch, or undefined if the patch created it. */
  origin: string | undefined;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

interface ParsedJson extends JsonDocument {
  /** The value in a uniform notation, to detect modifications. */
  normalized: string;
}

/** Contents are never modified in place, so they are only parsed once, even by several patches. */
const parsedContents = new WeakMap<Uint8Array, ParsedJson>();

function parseContent(content: Uint8Array, text: string): ParsedJson {
  let parsed = parsedContents.get(content);
  if (!parsed) {
    const document = parseJson(text, { isTolerant: true });
    parsed = { ...document, normalized: stringifyJson(document.value) };
    parsedContents.set(content, parsed);
  }
  return parsed;
}

interface WorkspaceOptions {
  files: DatapackFiles;
  /** Directories of the overlays that are active for the source version. */
  overlays: string[];
  versions: { from: string; to: string };
  sourceFormat: PackFormat;
  grammars: readonly CommandGrammar[];
  diagnostics: DiagnosticLog;
}

/**
 * The working copy that one patch operates on. The input is never modified, and moves are tracked
 * so the report can distinguish them from deletions.
 */
export class Workspace implements PatchContext {
  private readonly files: Map<string, WorkingFile>;
  private readonly roots: string[];
  readonly versions: { from: string; to: string };
  readonly sourceFormat: PackFormat;
  readonly grammars: readonly CommandGrammar[];
  private readonly diagnostics: DiagnosticLog;

  constructor({
    files,
    overlays,
    versions,
    sourceFormat,
    grammars,
    diagnostics,
  }: WorkspaceOptions) {
    this.versions = versions;
    this.sourceFormat = sourceFormat;
    this.grammars = grammars;
    this.files = new Map(
      [...files].map(([path, content]) => [path, { content, origin: path }] as const),
    );
    this.roots = ['', ...overlays.map((directory) => `${directory}/`)];
    this.diagnostics = diagnostics;
  }

  /** The same files, understood as content of another version. Changes apply to both. */
  asVersion(version: string, grammars: readonly CommandGrammar[]): Workspace {
    const versions = { from: version, to: version };
    return Object.assign(Object.create(Workspace.prototype), this, { versions, grammars });
  }

  /** The current files, sorted by path. */
  get result(): Map<string, Uint8Array> {
    return new Map(this.sortedPaths().map((path) => [path, this.get(path).content]));
  }

  get origins(): Map<string, string | undefined> {
    return new Map(this.sortedPaths().map((path) => [path, this.get(path).origin]));
  }

  resources(registry?: string, { includesUnused = false } = {}): ResourceFile[] {
    return this.sortedPaths().flatMap((path) => {
      const file = this.toResource(path, registry);
      return file && (includesUnused || isReadByGame(file)) ? [file] : [];
    });
  }

  exists(path: string): boolean {
    return this.files.has(path);
  }

  readText(path: string): string {
    const { content } = this.get(path);
    try {
      return decoder.decode(content);
    } catch {
      this.reportAt(path).unsupported('The file is not valid UTF-8 text and was not migrated.');
      return '';
    }
  }

  writeText(path: string, text: string): void {
    const file = this.files.get(path);
    this.files.set(path, { content: encoder.encode(text), origin: file?.origin });
  }

  readJson(path: string): DataValue | undefined {
    const text = this.readText(path);
    if (text === '') return undefined;
    try {
      return cloneData(parseContent(this.get(path).content, text).value);
    } catch (error) {
      if (!(error instanceof DataSyntaxError)) throw error;
      this.reportAt(path).unsupported(`Invalid JSON was not migrated: ${error.message}.`);
      return undefined;
    }
  }

  writeJson(path: string, value: DataValue): void {
    if (!this.exists(path)) {
      this.writeText(path, `${stringifyJson(value)}\n`);
      return;
    }
    const text = this.readText(path);
    const original = text === '' ? undefined : parseContent(this.get(path).content, text);
    if (original?.normalized === stringifyJson(value)) return;
    if (original?.hasComments) {
      this.reportAt(path).info('Comments in this JSON file were removed.');
    }
    const lineEnding = /\r?\n$/.exec(text)?.[0] ?? '';
    this.writeText(path, stringifyJson(value, detectIndent(text)) + lineEnding);
  }

  move(from: string, to: string): void {
    if (from === to) return;
    const file = this.get(from);
    const existing = this.files.get(to);
    if (existing && !isSameContent(existing.content, file.content)) {
      this.reportAt(from).error(
        `Cannot move this file to "${to}" because a different file already exists there. Decide which one to keep and remove the other.`,
      );
      return;
    }
    this.files.delete(from);
    this.files.set(to, file);
  }

  delete(path: string): void {
    this.get(path);
    this.files.delete(path);
  }

  reportAt(path?: string, line?: number): Reporter {
    return this.diagnostics.reporterFor(path, line);
  }

  private get(path: string): WorkingFile {
    const file = this.files.get(path);
    if (!file) throw new Error(`File does not exist: ${path}`);
    return file;
  }

  private sortedPaths(): string[] {
    return [...this.files.keys()].sort();
  }

  private toResource(path: string, registry: string | undefined): ResourceFile | undefined {
    for (const [layer, root] of this.roots.entries()) {
      const match = path.startsWith(root) && /^data\/([^/]+)\/(.+)$/.exec(path.slice(root.length));
      if (!match) continue;
      const [, namespace, location] = match as unknown as [string, string, string];
      const directory = registry ?? registryOf(location);
      if (!location.startsWith(`${directory}/`)) continue;
      const name = location.slice(directory.length + 1).replace(/\.[^./]+$/, '');
      return { path, registry: directory, id: `${namespace}:${name}`, layer };
    }
    return undefined;
  }
}

/** The game skips files with an unknown extension and with characters that identifiers forbid. */
function isReadByGame({ path, registry, id }: ResourceFile): boolean {
  if (!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id)) return false;
  if (/^functions?$/.test(registry)) return path.endsWith('.mcfunction');
  return path.endsWith(/^structures?$/.test(registry) ? '.nbt' : '.json');
}

/** `tags` and `worldgen` group other registries, so their name has more than one segment. */
function registryOf(location: string): string {
  const segments = location.split('/');
  let length = 1;
  while (['tags', 'worldgen'].includes(segments[length - 1]!)) length++;
  return segments.slice(0, length).join('/');
}
