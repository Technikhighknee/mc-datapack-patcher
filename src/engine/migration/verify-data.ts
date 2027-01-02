import { type DataValue, isObject } from '../../formats/data.ts';
import { parseJson } from '../../formats/json.ts';
import { DataSyntaxError } from '../../formats/text-scanner.ts';
import { registriesOf } from '../../minecraft/official-registries.ts';
import { currentDirectoryName } from '../../minecraft/registries.ts';
import type { DataSchema, TypedValue } from '../../minecraft/schema/data-schema.ts';
import { schemaOf } from '../../minecraft/schema/official-schema.ts';
import { compareVersions } from '../../minecraft/versions.ts';
import { isSameId } from '../../patch-api/identifiers.ts';
import type { PatchContext, ResourceFile } from '../../patch-api/patch-context.ts';
import { References } from './references.ts';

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
  /**
   * Whether the game certainly loads nothing from this file. It accepts some references to missing
   * files, because it only looks for them when it needs them.
   */
  isFatal: boolean;
  /** Whether the game only compares the name, so a place that does not exist is never found. */
  isOnlyCompared?: boolean;
}

/** What the game only looks for when it needs it. */
const LATE_REFERENCES = new Set([
  'advancement',
  'function',
  'item_modifier',
  'loot_table',
  'predicate',
  'recipe',
]);
/** Conditions compared the names of these places until 1.20.4. Later, they look them up. */
const PLACES = new Set(['worldgen/biome', 'worldgen/structure']);
const FIRST_VERSION_THAT_LOOKS_UP_PLACES = '1.20.5';
/** Surface rules did so for longer. Measured on the official servers. */
export const FIRST_VERSION_THAT_LOOKS_UP_SURFACE_BIOMES = '26.2';
/** Until 1.19.2, sounds could be any sound of a resource pack. Later, those are objects. */
const FIRST_VERSION_THAT_LOOKS_UP_SOUNDS = '1.19.3';
/** Data of entities and blocks. The game does not check it before it uses it. */
const UNCHECKED_DATA = /(?:^|[.\]])(?:minecraft:)?(?:\w+_)?data(?:[.[]|$)|(?:^|[.\]])nbt(?:[.[]|$)/;

/** Finds everything in the JSON files of a datapack that a Minecraft version cannot load. */
export function findDataProblems(workspace: PatchContext, version: string): DataProblem[] {
  const registries = registriesOf(version);
  if (!registries) return [];
  const files = effectiveFiles(workspace.resources()).filter(
    (file) => file.path.endsWith('.json') && registries.readsDirectory(file.registry),
  );
  const references = new References(workspace, registries);
  const schema = schemaOf(version);
  const looksUpSounds = compareVersions(version, FIRST_VERSION_THAT_LOOKS_UP_SOUNDS) >= 0;
  const looksUpPlaces = compareVersions(version, FIRST_VERSION_THAT_LOOKS_UP_PLACES) >= 0;
  const looksUpSurfaceBiomes =
    compareVersions(version, FIRST_VERSION_THAT_LOOKS_UP_SURFACE_BIOMES) >= 0;
  return files.flatMap((file) =>
    checkFile(file, workspace.readText(file.path), schema, references).flatMap((problem) => {
      const target = problem.target?.split(' ')[0] ?? '';
      if (target === 'sound_event' && !looksUpSounds) return [];
      const isOnlyCompared =
        PLACES.has(target) &&
        (file.registry.startsWith('worldgen/')
          ? !looksUpSurfaceBiomes && /\bbiome_is(?:\[\d+\])?$/.test(problem.path)
          : !looksUpPlaces);
      return [{ file, ...problem, isOnlyCompared, isFatal: problem.isFatal && !isOnlyCompared }];
    }),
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
    return [{ kind: 'syntax', path: '', message: error.message, isFatal: true }];
  }
  if (registry.startsWith('tags/') || !schema.hasEntry('minecraft:resource', registry)) return [];
  const type = schema.entry('minecraft:resource', registry);
  const { typed, problems } = schema.check(value, type);
  const structure = problems.map(
    ({ path, message }): Finding => ({
      kind: 'structure',
      path: renderPath(path),
      message,
      isFatal: !UNCHECKED_DATA.test(renderPath(path)),
    }),
  );
  const pattern = registry === 'recipe' ? findPatternProblem(value) : undefined;
  const shape: Finding[] = pattern
    ? [{ kind: 'structure', path: 'pattern', message: pattern, isFatal: true }]
    : [];
  return [...structure, ...shape, ...findMissingReferences(typed, references)];
}

/** What the schema cannot describe about the pattern of a shaped recipe. */
function findPatternProblem(recipe: DataValue): string | undefined {
  if (!isObject(recipe) || !isSameId(recipe.type, 'crafting_shaped')) return undefined;
  const { pattern, key } = recipe;
  if (!Array.isArray(pattern) || !isObject(key)) return undefined;
  const rows = pattern.filter((row) => typeof row === 'string');
  if (new Set(rows.map((row) => row.length)).size > 1) return 'all rows must have the same width';
  const used = new Set(rows.join(''));
  const undefinedSymbol = [...used].find((symbol) => symbol !== ' ' && !Object.hasOwn(key, symbol));
  if (undefinedSymbol) return `\`${undefinedSymbol}\` is missing in \`key\``;
  const unused = Object.keys(key).find((symbol) => !used.has(symbol));
  return unused && `\`${unused}\` of \`key\` is not used`;
}

function findMissingReferences(
  typed: TypedValue,
  references: References,
  path: readonly (string | number)[] = [],
): Finding[] {
  if (typed.isOpaque) return [];
  const { value, registry, tags } = typed;
  const own: Finding[] = [];
  const problem = registry && typeof value === 'string' && describeInvalidId(value, typed);
  if (problem) {
    own.push({
      kind: 'structure',
      path: renderPath(path),
      message: problem,
      isFatal: !UNCHECKED_DATA.test(renderPath(path)),
    });
  }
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
      isFatal: !LATE_REFERENCES.has(registry) && !UNCHECKED_DATA.test(renderPath(path)),
    });
  }
  const nested = [...typed.children].flatMap(([key, child]) =>
    findMissingReferences(child, references, [...path, key]),
  );
  return [...own, ...nested];
}

/** What makes an identifier unusable, whether or not it exists. */
function describeInvalidId(id: string, { excluded, registry }: TypedValue): string | undefined {
  if (excluded?.some((name) => isSameId(id, name))) return `must not be \`${id}\``;
  // Before 1.16, attributes had names such as `generic.maxHealth`.
  if (registry === 'attribute') return undefined;
  // Removed components start with an exclamation mark.
  const plain = registry === 'data_component_type' ? id.replace(/^!/, '') : id.replace(/^#/, '');
  return /^(?:[a-z0-9_.-]*:)?[a-z0-9_./-]*$/.test(plain)
    ? undefined
    : `\`${id}\` is not a valid identifier`;
}

function renderPath(path: readonly (string | number)[]): string {
  return path
    .map((step, index) =>
      typeof step === 'number' ? `[${step}]` : index === 0 ? step : `.${step}`,
    )
    .join('');
}

const MAX_PROBLEMS_PER_FILE = 3;

/** What is wrong with one file, e.g. `` `pools[0].rolls`: is missing ``. */
export function describeProblems(problems: readonly DataProblem[]): string {
  const texts = problems
    .slice(0, MAX_PROBLEMS_PER_FILE)
    .map(({ path, message }) => (path ? `\`${path}\`: ${message}` : message));
  const others = problems.length - texts.length;
  return texts.join('; ') + (others > 0 ? ` (and ${others} more)` : '');
}
