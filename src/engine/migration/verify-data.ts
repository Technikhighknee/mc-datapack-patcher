import { parseJson } from '../../formats/json.ts';
import { DataSyntaxError } from '../../formats/text-scanner.ts';
import { registriesOf } from '../../minecraft/official-registries.ts';
import { currentDirectoryName, type Registries } from '../../minecraft/registries.ts';
import type { DataSchema, TypedValue } from '../../minecraft/schema/data-schema.ts';
import { schemaOf } from '../../minecraft/schema/official-schema.ts';
import type { ResourceFile } from '../../patch-api/patch-context.ts';
import type { Workspace } from './workspace.ts';

export interface DataProblem {
  file: ResourceFile;
  /**
   * - `syntax`: the file is not valid JSON.
   * - `structure`: a value has another form than the game expects.
   * - `reference`: a value refers to something that does not exist.
   */
  kind: 'syntax' | 'structure' | 'reference';
  /** Where the problem is, e.g. `pools[0].rolls`. Empty for the whole file. */
  path: string;
  message: string;
  /** What a reference points to, e.g. `recipe a:b`. */
  target?: string;
  /** Whether a mod or another datapack probably provides the target. */
  isExternal?: boolean;
}

/** Finds everything in the JSON files of a datapack that a Minecraft version cannot load. */
export function findDataProblems(workspace: Workspace, version: string): DataProblem[] {
  const registries = registriesOf(version);
  if (!registries) return [];
  const files = effectiveFiles(workspace.resources()).filter(
    (file) => file.path.endsWith('.json') && registries.readsDirectory(file.registry),
  );
  const own = new Set(
    workspace.resources().map((file) => `${currentDirectoryName(file.registry)} ${file.id}`),
  );
  const references = new References(registries, own);
  const schema = schemaOf(version);
  return files.flatMap((file) =>
    checkFile(file, workspace.readText(file.path), schema, references).map((problem) => ({
      file,
      ...problem,
    })),
  );
}

/** Overlays replace files of the main pack, except for tags, which are merged. */
function effectiveFiles(files: readonly ResourceFile[]): ResourceFile[] {
  const effective = new Map<string, ResourceFile>();
  for (const file of files.toSorted((left, right) => left.layer - right.layer)) {
    const isMerged = file.registry.startsWith('tags/');
    effective.set(isMerged ? file.path : `${file.registry} ${file.id}`, file);
  }
  return [...effective.values()];
}

type Finding = Omit<DataProblem, 'file'>;

function checkFile(
  file: ResourceFile,
  text: string,
  schema: DataSchema,
  references: References,
): Finding[] {
  const registry = currentDirectoryName(file.registry);
  let value: ReturnType<typeof parseJson>['value'];
  try {
    ({ value } = parseJson(text, { isTolerant: true }));
  } catch (error) {
    if (!(error instanceof DataSyntaxError)) throw error;
    return [{ kind: 'syntax', path: '', message: error.message }];
  }
  if (registry.startsWith('tags/') || !schema.hasEntry('minecraft:resource', registry)) return [];
  const type = schema.entry('minecraft:resource', registry);
  const { typed, problems } = schema.check(value, type);
  const structure = problems.map(
    ({ path, message }): Finding => ({ kind: 'structure', path: renderPath(path), message }),
  );
  return [...structure, ...findMissingReferences(typed, references)];
}

function findMissingReferences(
  typed: TypedValue,
  references: References,
  path: readonly (string | number)[] = [],
): Finding[] {
  if (typed.isOpaque) return [];
  const { value, registry, tags } = typed;
  const own: Finding[] = [];
  if (
    registry &&
    typeof value === 'string' &&
    references.exists(registry, tags === 'implicit' ? `#${value}` : value) === false
  ) {
    own.push({
      kind: 'reference',
      path: renderPath(path),
      message: `the ${registry.replace(/^.*\//, '').replaceAll('_', ' ')} \`${value}\` does not exist`,
      target: `${registry} ${value}`,
      isExternal: references.isExternal(value),
    });
  }
  const nested = [...typed.children].flatMap(([key, child]) =>
    findMissingReferences(child, references, [...path, key]),
  );
  return [...own, ...nested];
}

/** Knows what the game and the datapack provide. */
class References {
  private readonly registries: Registries;
  private readonly own: ReadonlySet<string>;
  private readonly namespaces: ReadonlySet<string>;

  constructor(registries: Registries, own: ReadonlySet<string>) {
    this.registries = registries;
    this.own = own;
    this.namespaces = new Set([...own].map((entry) => namespaceOf(entry.split(' ')[1]!)));
  }

  /** Undefined if it cannot be decided, for example for values of macros. */
  exists(registry: string, id: string): boolean | undefined {
    const isTag = id.startsWith('#');
    const name = isTag ? `tags/${registry}` : registry;
    const plain = id.replace(/^[#!]/, '');
    if (!/^(?:[a-z0-9_.-]+:)?[a-z0-9_./-]+$/.test(plain)) return undefined;
    const full = plain.includes(':') ? plain : `minecraft:${plain}`;
    if (this.own.has(`${name} ${full}`)) return true;
    return this.registries.has(name, full);
  }

  /** Whether neither the game nor the datapack uses the namespace. */
  isExternal(id: string): boolean {
    const namespace = namespaceOf(id);
    return namespace !== 'minecraft' && !this.namespaces.has(namespace);
  }
}

function namespaceOf(id: string): string {
  return /^[#!]?([^:]+):/.exec(id)?.[1] ?? 'minecraft';
}

function renderPath(path: readonly (string | number)[]): string {
  return path
    .map((step, index) =>
      typeof step === 'number' ? `[${step}]` : index === 0 ? step : `.${step}`,
    )
    .join('');
}
