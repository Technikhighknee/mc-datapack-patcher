import { type DataObject, type DataValue, isObject } from '../../formats/data.ts';
import { REFERENCED_LOOT_TABLES } from '../../minecraft/loot-table-references.ts';
import { registriesOf } from '../../minecraft/official-registries.ts';
import { currentDirectoryName } from '../../minecraft/registries.ts';
import { compareVersions } from '../../minecraft/versions.ts';
import { replaceReferences } from '../../patch-api/changes/typed-editor.ts';
import { createResource, resourcePath } from '../../patch-api/generated-files.ts';
import { defineTag } from '../../patch-api/generated-tags.ts';
import { withNamespace } from '../../patch-api/identifiers.ts';
import type { PatchContext, Reporter } from '../../patch-api/patch-context.ts';
import { hideGameFiles, METADATA_PATH } from '../pack-metadata.ts';
import { References, referenceTo } from './references.ts';
import type { KnownProblems } from './report-data-problems.ts';
import { type DataProblem, describeProblems, findDataProblems } from './verify-data.ts';
import type { Workspace } from './workspace.ts';

/*
 * Older versions skip content that they cannot load and run the rest of a datapack. Newer versions
 * are stricter: the same mistake stops a whole function, or even the world. The boundaries were
 * measured on the official servers.
 */
const FIRST_VERSION_WITH_OPTIONAL_TAG_ENTRIES = '1.16.2';
/** Measured with `"required": "false"` and `"replace": "true"`. */
const FIRST_VERSION_THAT_IGNORES_TEXT_IN_TAGS = '1.19';
const FIRST_VERSION_THAT_REJECTS_TEXT_IN_TAGS = '1.20.5';
const FIRST_VERSION_THAT_LOOKS_UP_FILES_IN_COMMANDS = '1.20.5';
const FIRST_VERSION_THAT_LOOKS_UP_TAGS = '1.21.2';
const FIRST_VERSION_THAT_REQUIRES_VALID_FILES = '26.3';
/** Conditions and functions of loot tables state their kind as `type`. */
const FIRST_VERSION_WITH_LOOT_TYPES = '26.3';

interface Step {
  from: string;
  to: string;
  isFirst: boolean;
}

const crosses = ({ from, to }: Step, version: string) =>
  compareVersions(from, version) < 0 && compareVersions(version, to) <= 0;

/**
 * One missing entry prevents a tag from loading. The other entries tell what the author wanted, so
 * the missing one becomes optional. This runs before the patch.
 */
export function repairTags(context: PatchContext, step: Step): void {
  if (step.isFirst) correctBooleansInTags(context, step);
  const isPossible = compareVersions(step.to, FIRST_VERSION_WITH_OPTIONAL_TAG_ENTRIES) >= 0;
  if (!isPossible || !(step.isFirst || crosses(step, FIRST_VERSION_WITH_OPTIONAL_TAG_ENTRIES))) {
    return;
  }
  const references = References.of(context, step.from);
  if (!references) return;
  for (const file of context.resources()) {
    if (!file.registry.startsWith('tags/') || !file.path.endsWith('.json')) continue;
    const tag = context.readJson(file.path);
    if (!isObject(tag) || !Array.isArray(tag.values)) continue;
    const registry = currentDirectoryName(file.registry).slice('tags/'.length);
    const missing: string[] = [];
    const values = tag.values.map((entry): DataValue => {
      const id = isObject(entry) ? entry.id : entry;
      if (typeof id !== 'string' || (isObject(entry) && entry.required === false)) return entry;
      if (references.exists(registry, id) !== false) return entry;
      missing.push(id);
      return { id, required: false };
    });
    if (missing.length === 0) continue;
    context.writeJson(file.path, { ...tag, values });
    context
      .reportAt(file.path)
      .repaired(
        `Minecraft ${step.from} did not load this tag, because ${list(missing)} ${missing.length === 1 ? 'does' : 'do'} not exist. ${missing.length === 1 ? 'This entry is' : 'These entries are'} optional now, so the tag works with its other entries.`,
      );
  }
}

/**
 * Text and numbers instead of `true` and `false`: until 1.18.2, they had the same meaning. Until
 * 1.20.4, the game used the default instead. Newer versions reject the whole tag.
 */
function correctBooleansInTags(context: PatchContext, { from }: Step): void {
  const isUnderstood = compareVersions(from, FIRST_VERSION_THAT_IGNORES_TEXT_IN_TAGS) < 0;
  const isRejected = compareVersions(from, FIRST_VERSION_THAT_REJECTS_TEXT_IN_TAGS) >= 0;
  for (const file of context.resources()) {
    if (!file.registry.startsWith('tags/') || !file.path.endsWith('.json')) continue;
    const tag = context.readJson(file.path);
    if (!isObject(tag)) continue;
    const entries = Array.isArray(tag.values) ? tag.values.filter(isObject) : [];
    const report = context.reportAt(file.path);
    let isChanged = false;
    for (const [key, object] of [
      ['replace', tag] as const,
      ...entries.map((entry) => ['required', entry] as const),
    ]) {
      const value = object[key];
      if (value === undefined || value === null || typeof value === 'boolean') continue;
      const text = String(value).toLowerCase();
      const intended = text === 'true' || (isRejected && text === '1');
      isChanged = true;
      if (isUnderstood) object[key] = intended;
      else if (isRejected || (key === 'required' && !intended)) {
        object[key] = intended;
        report.repaired(
          `\`${key}\` was \`${JSON.stringify(value)}\` instead of \`${intended}\`, so Minecraft ${from} ${isRejected ? 'did not load this tag' : 'ignored it'}. It is \`${intended}\` now.`,
        );
      } else {
        delete object[key];
        report.repaired(
          `\`${key}\` was \`${JSON.stringify(value)}\`, which is no boolean. Minecraft ${from} ignored it, and newer versions would not load the tag, so it was removed. The tag works as before.`,
        );
      }
    }
    if (isChanged) context.writeJson(file.path, tag);
  }
}

/** Keeps commands and files working that refer to something missing. Runs after the patch. */
export function defineMissingContent(context: PatchContext, step: Step): void {
  if (crosses(step, FIRST_VERSION_THAT_LOOKS_UP_FILES_IN_COMMANDS)) {
    defineMissingFiles(context, step);
  }
  if (crosses(step, FIRST_VERSION_THAT_LOOKS_UP_TAGS)) defineMissingTags(context, step);
}

/** Files that do nothing, as the missing ones did. */
const NEUTRAL_FILES: Record<string, { content: DataObject; description: string }> = {
  predicate: {
    content: { condition: 'minecraft:random_chance', chance: 0 },
    description: 'a predicate that is never fulfilled',
  },
  loot_table: { content: { pools: [] }, description: 'an empty loot table' },
  item_modifier: {
    content: { function: 'minecraft:set_count', count: 0, add: true },
    description: 'an item modifier that changes nothing',
  },
};

function neutralContent(registry: string, version: string): DataObject {
  const { content } = NEUTRAL_FILES[registry]!;
  const { condition, function: modifier, ...rest } = content;
  const type = condition ?? modifier;
  const hasTypes = compareVersions(version, FIRST_VERSION_WITH_LOOT_TYPES) >= 0;
  return hasTypes && type ? { type, ...rest } : content;
}

/** Defines the files that functions refer to, because one missing file stops the whole function. */
function defineMissingFiles(context: PatchContext, step: Step): void {
  let missing: MissingFiles | undefined;
  const only = { files: isFunction, text: /\b(?:predicate|loot|modify)\b/ };
  replaceReferences(context, only, (registry, id, { report }) => {
    if (!NEUTRAL_FILES[registry]) return id;
    missing ??= new MissingFiles(context, step, findUnloadableFiles(context, step.to));
    missing.define(registry, id, report, 'this function');
    return id;
  });
}

/** Creates files that do nothing wherever the datapack refers to files that do not exist. */
class MissingFiles {
  private readonly context: PatchContext;
  private readonly step: Step;
  private readonly unloadable: ReadonlyMap<string, string>;
  private readonly references: References | undefined;
  private readonly defined = new Set<string>();

  /** `unloadable` contains the paths of files that exist, but that the game ignores. */
  constructor(context: PatchContext, step: Step, unloadable: ReadonlyMap<string, string>) {
    this.context = context;
    this.step = step;
    this.unloadable = unloadable;
    this.references = References.of(context, step.to, new Set(unloadable.keys()));
  }

  define(registry: string, id: string, report: Reporter, consumer: string): void {
    const key = referenceTo({ registry, id: withNamespace(id) });
    if (this.defined.has(key) || this.references?.exists(registry, id) !== false) return;
    this.defined.add(key);
    const { context, step } = this;
    const broken = this.unloadable.get(key);
    if (broken && context.exists(broken)) context.move(broken, `${broken}.disabled`);
    const path = broken ?? resourcePath(context, registry, id);
    context.writeJson(path, neutralContent(registry, step.to));

    const kind = registry.replace('_', ' ');
    const explanation = broken
      ? `The game cannot load the ${kind} \`${id}\`, so it had no effect.`
      : `The ${kind} \`${id}\` does not exist, so it had no effect.`;
    const advice = broken
      ? `The original is in \`${broken}.disabled\`.`
      : this.references.isExternal(id)
        ? 'If you use the datapack that contains it, delete this file, because it could replace the original.'
        : 'Replace it with what you need.';
    report.repaired(
      `${explanation} Since ${step.to}, this would prevent ${consumer} from loading, so \`${path}\` now contains ${NEUTRAL_FILES[registry]!.description}. ${advice}`,
    );
  }
}

function defineMissingTags(context: PatchContext, step: Step): void {
  const references = References.of(context, step.to);
  if (!references) return;
  const defined = new Set<string>();
  const files = (registry: string) => !registry.startsWith('tags/');
  replaceReferences(context, { files, text: /#/ }, (registry, id, { report }) => {
    if (!registry.startsWith('tags/') || references.exists(registry, id) !== false) return id;
    const tag = registry.slice('tags/'.length);
    if (defined.has(`${tag} ${id}`)) return id;
    defined.add(`${tag} ${id}`);
    defineTag(context, tag, id, []);
    report.repaired(
      `The ${tag.replace(/^.*\//, '').replaceAll('_', ' ')} tag \`#${id}\` does not exist. Older versions treated it as empty, but ${step.to} would not load the file that uses it, so the datapack now defines it without entries. If another datapack defines it as well, the game combines both.`,
    );
    return id;
  });
}

const STRICT_RESOURCES = new Set([
  'advancement',
  'item_modifier',
  'loot_table',
  'predicate',
  'recipe',
]);

/**
 * A single invalid file or missing reference prevents the world from loading now, while older
 * versions ignored it. Returns the problems that remain.
 */
export function disableInvalidContent(
  workspace: Workspace,
  result: PatchContext,
  known: KnownProblems,
  step: Step,
): DataProblem[] {
  if (!crosses(step, FIRST_VERSION_THAT_REQUIRES_VALID_FILES)) {
    return findDataProblems(workspace, step.to);
  }
  completeFilters(workspace, step);
  // An empty tag is enough for most files, so they do not have to be disabled.
  defineMissingTags(result, step);
  const problems = findDataProblems(workspace, step.to);
  const disabled = disableInvalidFiles(workspace, problems, known, step);
  replaceMissingReferencesInFiles(result, step, disabled);
  return findDataProblems(workspace, step.to);
}

/**
 * Datapacks can hide files of the game. Other files of the game that refer to them were loaded
 * nevertheless, and now they would prevent the world from loading.
 */
function completeFilters(workspace: Workspace, step: Step): void {
  const references = References.of(workspace, step.to);
  const metadata = workspace.readJson(METADATA_PATH);
  if (!references || metadata === undefined) return;
  const hidden = new Set(references.hiddenFiles('recipe').map((id) => id.replace(/^.*\//, '')));
  const advancements = (registriesOf(step.to)?.names('advancement') ?? []).filter(
    (name) =>
      name.startsWith('recipes/') &&
      hidden.has(name.replace(/^.*\//, '')) &&
      references.exists('advancement', name),
  );
  if (advancements.length > 0) {
    const names = advancements.map((name) => name.slice('recipes/'.length)).sort();
    hideGameFiles(metadata, 'minecraft', `^advancement/recipes/(?:${names.join('|')})\\.json$`);
    workspace.writeJson(METADATA_PATH, metadata);
    workspace
      .reportAt(METADATA_PATH)
      .repaired(
        `The filter of the datapack hides recipes of the game: ${list(advancements.map((name) => name.replace(/^.*\//, '')))}. Since ${step.to}, the advancements of the game that unlock them would prevent the world from loading, so the filter hides them as well. They had no other purpose.`,
      );
  }
  for (const name of references.hiddenFiles('loot_table')) {
    const isNeeded = REFERENCED_LOOT_TABLES[name]?.some((path) => {
      const registry = path.slice(0, path.indexOf('/'));
      return !references.isHiddenFile(registry, path.slice(registry.length + 1));
    });
    if (!isNeeded) continue;
    const path = resourcePath(workspace, 'loot_table', `minecraft:${name}`);
    workspace.writeJson(path, neutralContent('loot_table', step.to));
    workspace
      .reportAt(path)
      .repaired(
        `The filter of the datapack hides the loot table \`minecraft:${name}\`, so it was empty. Since ${step.to}, the world would not load because the game still refers to it, so this file contains an empty loot table now.`,
      );
  }
}

function disableInvalidFiles(
  workspace: Workspace,
  problems: readonly DataProblem[],
  known: KnownProblems,
  step: Step,
): Map<string, string> {
  const invalid = new Map<string, DataProblem[]>();
  for (const problem of problems) {
    const { path, registry } = problem.file;
    if (!problem.isFatal || problem.isExternal) continue;
    if (!STRICT_RESOURCES.has(currentDirectoryName(registry))) continue;
    invalid.set(path, [...(invalid.get(path) ?? []), problem]);
  }
  const disabled = new Map<string, string>();
  for (const [path, found] of invalid) {
    const origin = workspace.origins.get(path) ?? path;
    const wasIgnored = found.some((problem) => known.explains(problem, origin));
    const { registry, id } = found[0]!.file;
    const isOverride = registriesOf(step.to)?.has(registry, id) === true;
    workspace.move(path, `${path}.disabled`);
    // The file of an overlay hid these. They must not become active now.
    for (const hidden of workspace.resources(registry)) {
      if (hidden.id === id) workspace.move(hidden.path, `${hidden.path}.disabled`);
    }
    // Either the file of the game or an empty loot table can take its place.
    const isReplaced = isOverride && (!wasIgnored || registry === 'loot_table');
    if (!isReplaced) disabled.set(referenceTo({ registry, id }), path);
    const report = workspace.reportAt(`${path}.disabled`);
    const reason = describeProblems(found);
    if (!wasIgnored) {
      report.unsupported(
        `Minecraft ${step.to} cannot load this file: ${reason}. It would prevent the world from loading, so it was disabled. Correct it and remove \`.disabled\` from its name.`,
      );
      continue;
    }
    if (isOverride) hideOverriddenFile(workspace, path, registry, id);
    report.repaired(
      `Older versions ignored this file, because it is invalid: ${reason}. Since ${step.to}, it would prevent the world from loading, so it was disabled.${isOverride ? ' The file of the game that it replaced has no effect either, as before.' : ''} To use it, correct it and remove \`.disabled\` from its name.`,
    );
  }
  return disabled;
}

/** The game now looks up all files when it loads the world, except for a few kinds. */
function replaceMissingReferencesInFiles(
  context: PatchContext,
  step: Step,
  disabled: ReadonlyMap<string, string>,
): void {
  const missing = new MissingFiles(context, step, disabled);
  const only = { files: (registry: string) => STRICT_RESOURCES.has(registry), text: /./ };
  replaceReferences(context, only, (registry, id, { report, parents }, file) => {
    // Data inside of items is still only looked up when the game uses it.
    const isInItem = parents.some(({ types }) => types.includes('DataComponentPatch'));
    if (!NEUTRAL_FILES[registry] || isInItem) return id;
    if (registry !== file.registry || withNamespace(id) !== file.id) {
      missing.define(registry, id, report, 'the world');
      return id;
    }
    report.repaired(
      `This ${registry.replace('_', ' ')} refers to itself, which had no effect. Since ${step.to}, this would prevent the world from loading, so the reference was replaced.`,
    );
    return createResource(context, registry, 'nothing', neutralContent(registry, step.to));
  });
  // Functions look up their files for a longer time, so only the disabled ones are new to them.
  const inFunctions = { files: isFunction, text: /\b(?:predicate|loot|modify)\b/ };
  replaceReferences(context, inFunctions, (registry, id, { report }) => {
    const isDisabled = disabled.has(referenceTo({ registry, id: withNamespace(id) }));
    if (NEUTRAL_FILES[registry] && isDisabled)
      missing.define(registry, id, report, 'this function');
    return id;
  });
  const references = References.of(context, step.to, new Set(disabled.keys()));
  if (!references) return;
  for (const { path } of context.resources('advancement')) {
    const advancement = path.endsWith('.json') ? context.readJson(path) : undefined;
    if (!isObject(advancement) || !isObject(advancement.criteria)) continue;
    const missing = Object.values(advancement.criteria).flatMap((criterion) =>
      isObject(criterion) ? removeMissingRecipes(criterion, references) : [],
    );
    if (missing.length === 0) continue;
    context.writeJson(path, advancement);
    context
      .reportAt(path)
      .repaired(
        `Players cannot unlock or craft recipes that do not exist: ${list(missing)}. Since ${step.to}, such a criterion would prevent the world from loading, so it can no longer be fulfilled at all.`,
      );
  }
}

/** Returns the recipes that a criterion waits for in vain. */
function removeMissingRecipes(criterion: DataObject, references: References): string[] {
  const { conditions } = criterion;
  const recipes = isObject(conditions) ? conditions.recipes : undefined;
  if (!isObject(conditions) || recipes === undefined) return [];
  const all = Array.isArray(recipes) ? recipes : [recipes];
  const isMissing = (id: DataValue) =>
    typeof id === 'string' && references.exists('recipe', id) === false;
  const missing = all.filter(isMissing) as string[];
  if (missing.length === 0) return [];
  if (missing.length < all.length) conditions.recipes = all.filter((id) => !isMissing(id));
  else {
    criterion.trigger = 'minecraft:impossible';
    delete criterion.conditions;
  }
  return missing;
}

/** Nothing was loaded in place of the file, not even the file of the game with the same name. */
function hideOverriddenFile(
  workspace: Workspace,
  path: string,
  registry: string,
  id: string,
): void {
  if (registry === 'loot_table') {
    workspace.writeJson(path, NEUTRAL_FILES.loot_table!.content);
    return;
  }
  const metadata = workspace.readJson(METADATA_PATH);
  if (metadata === undefined) return;
  const [namespace, name] = id.split(':') as [string, string];
  hideGameFiles(metadata, namespace, exactly(`${registry}/${name}.json`));
  if (registry === 'recipe') {
    // The advancement of the game that unlocks the recipe would refer to a missing one.
    hideGameFiles(
      metadata,
      namespace,
      `^advancement/recipes/[^/]+/${exactly(`${name}.json`).slice(1)}`,
    );
  }
  workspace.writeJson(METADATA_PATH, metadata);
}

/** A regular expression for one path. */
function exactly(path: string): string {
  return `^${path.replaceAll('.', '\\.')}$`;
}

/** Returns the paths of the files by their references. */
function findUnloadableFiles(context: PatchContext, version: string): Map<string, string> {
  return new Map(
    findDataProblems(context, version)
      .filter((problem) => problem.isFatal && !problem.isExternal)
      .map(({ file }) => [referenceTo(file), file.path]),
  );
}

const isFunction = (registry: string) => currentDirectoryName(registry) === 'function';

function list(ids: readonly string[]): string {
  const shown = ids.slice(0, 3).map((id) => `\`${id}\``);
  const others = ids.length - shown.length;
  return shown.join(', ') + (others > 0 ? ` and ${others} more` : '');
}
