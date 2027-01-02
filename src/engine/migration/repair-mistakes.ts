import {
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  replaceProperties,
  visitObjects,
} from '../../formats/data.ts';
import { parseJson } from '../../formats/json.ts';
import { unwrapNumberProvider } from '../../minecraft/number-providers.ts';
import { currentDirectoryName } from '../../minecraft/registries.ts';
import type { TypedValue } from '../../minecraft/schema/data-schema.ts';
import { schemaOf } from '../../minecraft/schema/official-schema.ts';
import { compareVersions } from '../../minecraft/versions.ts';
import { applyChanges, type } from '../../patch-api/changes/change.ts';
import { replaceReferences } from '../../patch-api/changes/typed-editor.ts';
import { checksum, createOptionalTag } from '../../patch-api/generated-tags.ts';
import { withNamespace } from '../../patch-api/identifiers.ts';
import type { PatchContext, Reporter } from '../../patch-api/patch-context.ts';
import { References } from './references.ts';
import { FIRST_VERSION_THAT_LOOKS_UP_SURFACE_BIOMES } from './verify-data.ts';

/**
 * Until 1.20.4, the game ignored optional properties that it could not read, and used a default for
 * unknown blocks and entities. Since 1.20.5, such data prevents the world from loading. Measured on
 * the official servers.
 */
const FIRST_STRICT_VERSION = '1.20.5';

/**
 * Until 26.1.2, many properties with a default used it if their value was not allowed, such as a
 * number outside of its limits. Since 26.2, such a value is an error. This is visible in the code
 * of the official servers, and the defaults stayed the same.
 */
const FIRST_VERSION_WITHOUT_FALLBACKS = '26.2';
/** The properties with such a default outside of the data of worlds. */
const FALLBACK_PROPERTIES =
  /(?:^|\.)(?:category|experience|cookingtime|decal|bonus_rolls|add|scale|count)$/;

const LONGEST_NAME = 80;

interface Step {
  from: string;
  to: string;
}

const crosses = ({ from, to }: Step, version: string) =>
  compareVersions(from, version) < 0 && compareVersions(version, to) <= 0;
const becomesStrict = (step: Step) => crosses(step, FIRST_STRICT_VERSION);

/**
 * Since 1.20.3, the game rejects a whole text if one of its properties has the wrong type. Before,
 * it understood them, which the patch to that version takes care of.
 */
const FIRST_VERSION_WITH_STRICT_TEXT = '1.20.3';
const STYLES = ['bold', 'italic', 'underlined', 'strikethrough', 'obfuscated'];

/** Icons and results of recipes named their item in `item` before. */
const FIRST_VERSION_WITH_ITEM_ID = '1.20.5';

/** Files for newer versions sometimes still contain the numbers of 1.20.4. */
function unwrapNumbers(context: PatchContext, version: string): void {
  for (const { path, registry } of context.resources()) {
    const isAffected = registry === 'dimension_type' || registry.startsWith('worldgen/');
    if (!isAffected || !path.endsWith('.json')) continue;
    const json = context.readJson(path);
    if (json === undefined) continue;
    const before = JSON.stringify(json);
    const updated = visitObjects(json, unwrapNumberProvider);
    if (JSON.stringify(updated) === before) continue;
    context.writeJson(path, updated);
    context
      .reportAt(path)
      .repaired(
        `This file contains numbers in the format of versions before ${FIRST_VERSION_WITH_ITEM_ID}, so Minecraft ${version} could not load it. They have the new format now, without the object \`value\`.`,
      );
  }
}

/** Corrects mistakes in the original datapack if it is obvious what was meant. */
export function repairSourceMistakes(context: PatchContext, version: string): void {
  correctTypingErrors(context, version);
  if (compareVersions(version, FIRST_VERSION_WITH_STRICT_TEXT) < 0) return;
  applyChanges([
    {
      title: 'Styles of text are true or false',
      at: type('TextObject'),
      mentions: STYLES,
      update: (text, { report, isPattern }) => {
        if (!isPattern) correctStyles(text, version, report);
      },
    },
  ]).apply(context);
  if (compareVersions(version, FIRST_VERSION_WITH_ITEM_ID) < 0) return;
  unwrapNumbers(context, version);
  applyChanges([
    {
      title: 'Item stacks name their item in `id`',
      at: type('ItemStack'),
      mentions: ['item'],
      update: (stack, { report, isFile }) => {
        if (!isFile || stack.id !== undefined || typeof stack.item !== 'string') return;
        const { item, ...rest } = stack;
        replaceProperties(stack, [['id', item], ...Object.entries(rest)]);
        report.repaired(
          `The item \`${item}\` was in \`item\`, as in versions before ${FIRST_VERSION_WITH_ITEM_ID}, so Minecraft ${version} did not load this file. It is in \`id\` now, so the file works.`,
        );
      },
    },
  ]).apply(context);
}

function correctStyles(text: DataObject, version: string, report: Reporter): void {
  for (const style of STYLES) {
    const value = text[style];
    if (value !== 'true' && value !== 'false') continue;
    text[style] = value === 'true';
    report.repaired(
      `The text style \`${style}\` was the string \`"${value}"\`, so Minecraft ${version} rejected the whole text. It is \`${value}\` without quotes now, so the text appears.`,
    );
  }
}

/** Corrects identifiers that do not exist if it is obvious what was meant. */
function correctTypingErrors(context: PatchContext, version: string): void {
  const references = References.of(context, version);
  if (!references) return;
  const corrections = new Map<string, string | undefined>();
  const unreadable = new Set(
    context.resources().flatMap(({ path }) => (isReadable(context, path) ? [] : [path])),
  );
  const everything = { files: () => true, text: /./, except: unreadable };
  replaceReferences(context, everything, (registry, id, { report }) => {
    const key = `${registry} ${id}`;
    if (!corrections.has(key)) corrections.set(key, references.findSimilar(registry, id));
    const correction = corrections.get(key);
    if (!correction) return id;
    const kind = registry
      .replace(/^tags\/(.*)$/, '$1 tag')
      .replace(/^worldgen\//, '')
      .replaceAll('_', ' ');
    report.repaired(
      `The ${kind} \`${id}\` does not exist, so this had no effect. It looks like a typing error and was corrected to \`${correction}\`. If you meant something else, change it.`,
    );
    return correction;
  });
}

/** Removes what the game already ignored in the data of worlds. Runs before the patch. */
export function repairWorldData(context: PatchContext, step: Step): void {
  const losesFallbacks = crosses(step, FIRST_VERSION_WITHOUT_FALLBACKS);
  if (becomesStrict(step) || losesFallbacks) {
    removeUnreadableProperties(context, step, losesFallbacks ? FALLBACK_PROPERTIES : undefined);
  }
  if (becomesStrict(step)) replaceUnknownDefaults(context, step);
}

/** `elsewhere` are the properties that may be removed from other data than that of worlds. */
function removeUnreadableProperties(
  context: PatchContext,
  { from, to }: Step,
  elsewhere: RegExp | undefined,
): void {
  const schema = schemaOf(from);
  const references = References.of(context, from);
  for (const { path, registry } of context.resources()) {
    const allowed = isWorldData(registry) ? /./ : elsewhere;
    if (!allowed || !path.endsWith('.json')) continue;
    if (!schema.hasEntry('minecraft:resource', registry)) continue;
    const type = schema.entry('minecraft:resource', registry);
    if (!isReadable(context, path)) continue;
    const original = context.readJson(path) ?? null;
    if (original === null) continue;
    let value: DataValue = original;
    const removed: string[] = [];
    const problemsOf = (data: DataValue): Problem[] => {
      const { typed, problems } = schema.check(data, type);
      return [...problems, ...(references ? findUnknownNames(typed, references) : [])];
    };
    for (let problems = problemsOf(value); problems.length > 0; problems = problemsOf(value)) {
      const repaired = withoutOptional(value, problems[0]!.path, (data) => {
        // Without a property that is required, there is another problem instead.
        const others = problemsOf(data);
        const isKnown = (other: Problem) =>
          problems.some(
            ({ path, message }) =>
              message === other.message && path.join('.') === other.path.join('.'),
          );
        return others.length < problems.length && others.every(isKnown);
      });
      if (!repaired || !allowed.test(repaired.path)) break;
      value = repaired.value;
      removed.push(`\`${repaired.path}\` (${problems[0]!.message})`);
    }
    if (removed.length === 0) continue;
    context.writeJson(path, value);
    context
      .reportAt(path)
      .repaired(
        `Minecraft ${from} could not read ${removed.join(', ')} and used the default instead. Since ${to}, the game would reject the whole file, so this was removed. Nothing changes in the game, but you may have wanted something else.`,
      );
  }
}

interface Problem {
  path: readonly (string | number)[];
  message: string;
}

/** Finds names of things that only the game defines, such as particles and sounds. */
function findUnknownNames(
  { value, registry, children, isOpaque }: TypedValue,
  references: References,
  path: readonly (string | number)[] = [],
): Problem[] {
  if (isOpaque) return [];
  const nested = [...children].flatMap(([key, child]) =>
    findUnknownNames(child, references, [...path, key]),
  );
  const isUnknown =
    registry !== undefined &&
    typeof value === 'string' &&
    !Object.hasOwn(DEFAULTS, registry) &&
    !references.isExtensible(registry) &&
    references.exists(registry, value) === false;
  if (!isUnknown) return nested;
  const kind = registry.replace(/^.*\//, '').replaceAll('_', ' ');
  return [...nested, { path, message: `the ${kind} \`${value}\` does not exist` }];
}

/**
 * Removes the innermost property around a problem that the game can do without. Without a property
 * that is required, the object around it would have a problem instead.
 */
function withoutOptional(
  value: DataValue,
  path: readonly (string | number)[],
  isBetter: (value: DataValue) => boolean,
): { value: DataValue; path: string } | undefined {
  for (let length = path.length; length > 0; length--) {
    const key = path[length - 1]!;
    if (typeof key !== 'string') continue;
    const candidate = cloneData(value);
    let parent: DataValue | undefined = candidate;
    for (const step of path.slice(0, length - 1)) {
      if (Array.isArray(parent)) parent = parent[Number(step)];
      else parent = isObject(parent) ? parent[step] : undefined;
    }
    if (!isObject(parent) || !Object.hasOwn(parent, key)) continue;
    delete parent[key];
    if (isBetter(candidate)) return { value: candidate, path: path.slice(0, length).join('.') };
  }
  return undefined;
}

/** What the game used for unknown identifiers. */
const DEFAULTS: Record<string, string> = {
  block: 'minecraft:air',
  entity_type: 'minecraft:pig',
};

function replaceUnknownDefaults(context: PatchContext, { from, to }: Step): void {
  const references = References.of(context, from);
  if (!references) return;
  const only = { files: isWorldData, text: /./ };
  replaceReferences(context, only, (registry, id, { report }) => {
    const replacement = DEFAULTS[registry];
    if (!replacement || id.startsWith('#') || references.exists(registry, id) !== false) return id;
    report.repaired(
      `The ${registry.replace('_', ' ')} \`${id}\` does not exist. Minecraft ${from} used \`${replacement}\` instead, but since ${to}, this would prevent the world from loading. The file now contains \`${replacement}\`. Replace it with what you need.`,
    );
    return replacement;
  });
}

/**
 * Conditions could ask for biomes and structures that do not exist, for example those of another
 * datapack. Now, only tags may contain them. Runs after the patch.
 */
export function keepUnknownPlaces(context: PatchContext, step: Step): void {
  if (crosses(step, FIRST_VERSION_THAT_LOOKS_UP_SURFACE_BIOMES)) keepUnknownSurfaceBiomes(context);
  if (!becomesStrict(step)) return;
  const references = References.of(context, step.to);
  if (!references) return;
  correctTagsOfItems(context, step, references);
  const only = { files: (registry: string) => !isWorldData(registry), text: /biomes|structures/ };
  replaceReferences(context, only, (registry, id, { report, parents }) => {
    if (registry !== 'worldgen/biome' && registry !== 'worldgen/structure') return id;
    const isCondition = parents.at(-1)?.types.includes('LocationPredicate');
    if (!isCondition || id.startsWith('#') || references.exists(registry, id) !== false) return id;
    const full = withNamespace(id);
    const tag = createOptionalTag(context, registry, [full], nameOf(full));
    report.repaired(
      `The ${registry.replace('worldgen/', '')} \`${id}\` does not exist, so this condition is never fulfilled${references.isExternal(id) ? ' unless another datapack contains it' : ''}. Since ${step.to}, the game would not load the file, so it now uses the tag \`${tag}\`, which may contain missing entries.`,
    );
    return tag;
  });
}

/** `#minecraft:potion` means the item if there is no such tag. Older versions only found nothing. */
function correctTagsOfItems(
  context: PatchContext,
  { from, to }: Step,
  references: References,
): void {
  const correct = (predicate: DataObject, registry: 'item' | 'block', report: Reporter) => {
    const tag = predicate[`${registry}s`];
    if (typeof tag !== 'string' || !tag.startsWith('#')) return;
    const id = tag.slice(1);
    if (references.exists(registry, tag) !== false || !references.exists(registry, id)) return;
    predicate[`${registry}s`] = id;
    report.repaired(
      `There is no tag \`${tag}\`, so Minecraft ${from} never found anything here, and ${to} would not load the file. The ${registry} \`${id}\` exists, so it is used now. Change it if you meant something else.`,
    );
  };
  applyChanges([
    {
      title: 'Predicates use the item if there is no tag with its name',
      at: type('ItemPredicate'),
      mentions: ['items'],
      update: (predicate, { report }) => correct(predicate, 'item', report),
    },
    {
      title: 'Predicates use the block if there is no tag with its name',
      at: type('BlockPredicate'),
      mentions: ['blocks'],
      update: (predicate, { report }) => correct(predicate, 'block', report),
    },
  ]).apply(context);
}

function keepUnknownSurfaceBiomes(context: PatchContext): void {
  const registry = 'worldgen/biome';
  const { to } = context.versions;
  const references = References.of(context, to);
  if (!references) return;
  applyChanges([
    {
      title: 'Surface rules ask for missing biomes with a tag',
      at: type('BiomeCondition'),
      update: (condition, { report }) => {
        const biomes = [condition.biome_is].flat();
        if (!biomes.every((biome) => typeof biome === 'string')) return;
        const missing = biomes.filter(
          (biome) => !biome.startsWith('#') && references.exists(registry, biome) === false,
        );
        if (missing.length === 0) return;
        const ids = biomes.map(withNamespace);
        const tag = createOptionalTag(context, registry, ids, nameOf(ids.join('_or_')));
        condition.biome_is = tag;
        report.repaired(
          `This surface rule asks for biomes that do not exist: ${missing.map((id) => `\`${id}\``).join(', ')}. Since ${to}, this would prevent the world from loading, so the rule now uses the tag \`${tag}\`, which may contain missing entries. Nothing changes in the game.`,
        );
      },
    },
  ]).apply(context);
}

/** Invalid files are reported elsewhere. */
function isReadable(context: PatchContext, path: string): boolean {
  if (!path.endsWith('.json')) return true;
  try {
    parseJson(context.readText(path), { isTolerant: true });
    return true;
  } catch {
    return false;
  }
}

function nameOf(id: string): string {
  return `${id.replace(/[:/]/g, '_').slice(0, LONGEST_NAME)}_${checksum(id)}`;
}

/** The game loads these files together with the world, in contrast to recipes or functions. */
function isWorldData(registry: string): boolean {
  const name = currentDirectoryName(registry);
  return name.startsWith('worldgen/') || WORLD_REGISTRIES.has(name);
}

const WORLD_REGISTRIES = new Set([
  'chat_type',
  'damage_type',
  'dimension',
  'dimension_type',
  'trim_material',
  'trim_pattern',
]);
