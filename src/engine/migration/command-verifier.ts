import { isObject } from '../../formats/data.ts';
import type { CommandGrammar, ParsedArgument } from '../../formats/grammar/command-grammar.ts';
import { grammarOf } from '../../formats/grammar/command-grammars.ts';
import { registriesOf } from '../../minecraft/official-registries.ts';
import type { Registries } from '../../minecraft/registries.ts';
import { parseSelector } from '../../minecraft/selectors.ts';
import { compareVersions } from '../../minecraft/versions.ts';
import { withNamespace } from '../../patch-api/identifiers.ts';
import type { PatchContext, ResourceFile } from '../../patch-api/patch-context.ts';
import { References } from './references.ts';

/** Since then, commands look up advancements, and those without their parent are not loaded. */
const FIRST_VERSION_THAT_LOOKS_UP_ADVANCEMENTS = '26.4';
/** Before, tags that do not exist were empty. */
const FIRST_VERSION_THAT_LOOKS_UP_TAGS = '1.21.2';

/**
 * Arguments that the game looks up when it loads a function, besides those that state their
 * registry in the official command tree.
 */
const LOOKED_UP_REGISTRIES: Record<string, string> = {
  'minecraft:block_predicate': 'block',
  'minecraft:block_state': 'block',
  'minecraft:entity_summon': 'entity_type',
  'minecraft:item_enchantment': 'enchantment',
  'minecraft:item_predicate': 'item',
  'minecraft:item_stack': 'item',
  'minecraft:mob_effect': 'mob_effect',
  'minecraft:particle': 'particle_type',
};

/** Arguments that can be a selector. */
const SELECTOR_PARSERS = new Set([
  'minecraft:entity',
  'minecraft:game_profile',
  'minecraft:score_holder',
]);

/** Something that a command names, but that neither the game nor the datapack contains. */
export interface MissingEntry {
  registry: string;
  id: string;
  /**
   * - `missing`: nothing has this name.
   * - `external`: another datapack or a mod may provide it.
   * - `unloaded`: a file exists, but lacks its parent.
   */
  reason: 'missing' | 'external' | 'unloaded';
  /** What is missing. Commands with the same cause work again together. */
  cause: string;
  /** Whether it existed in another version of the game. */
  isKnown: boolean;
  /** Whether it decides what the last command of a chain does, e.g. after `execute ... run`. */
  isInLastCommand: boolean;
  /** Where the command that names it begins. */
  commandStart: number;
}

export interface CommandProblem {
  /** Where the rejected argument ends. */
  position: number;
  isIncomplete: boolean;
  missing?: MissingEntry;
}

/** Knows which commands one version of the game rejects when it loads the files of a datapack. */
export class CommandVerifier {
  private readonly grammar: CommandGrammar;
  private readonly references: References | undefined;
  /** The missing ancestors of advancements that are not loaded, by their references. */
  private readonly unloaded: ReadonlyMap<string, string>;
  private readonly looksUpTags: boolean;
  private readonly registries: Registries | undefined;

  private constructor(
    grammar: CommandGrammar,
    references: References | undefined,
    unloaded: ReadonlyMap<string, string>,
    looksUpTags: boolean,
    registries: Registries | undefined,
  ) {
    this.registries = registries;
    this.grammar = grammar;
    this.references = references;
    this.unloaded = unloaded;
    this.looksUpTags = looksUpTags;
  }

  /** Describes the current files. Returns undefined for versions without official data. */
  static of(context: PatchContext, version: string): CommandVerifier | undefined {
    const grammar = grammarOf(version);
    if (!grammar) return undefined;
    const isSince = (first: string) => compareVersions(version, first) >= 0;
    const unloaded = isSince(FIRST_VERSION_THAT_LOOKS_UP_ADVANCEMENTS)
      ? findAdvancementsWithoutParent(context, version)
      : new Map<string, string>();
    return new CommandVerifier(
      grammar,
      References.of(context, version, new Set(unloaded.keys())),
      unloaded,
      isSince(FIRST_VERSION_THAT_LOOKS_UP_TAGS),
      registriesOf(version),
    );
  }

  /** Packs for several versions contain files that the others ignore, e.g. in `functions`. */
  readsFile({ registry }: ResourceFile): boolean {
    return this.registries?.readsDirectory(registry) !== false;
  }

  findProblem(command: string): CommandProblem | undefined {
    const analysis = analyze(command, this.grammar);
    if ('position' in analysis) return analysis;
    for (const { registry, id, end, isInLastCommand, commandStart } of analysis) {
      if (id.startsWith('#') && !this.looksUpTags) continue;
      const missing = this.lookUp(registry, id);
      if (!missing) continue;
      return {
        position: end - 1,
        isIncomplete: false,
        missing: { ...missing, isInLastCommand, commandStart },
      };
    }
    return undefined;
  }

  private lookUp(
    registry: string,
    id: string,
  ): Omit<MissingEntry, 'isInLastCommand' | 'commandStart'> | undefined {
    if (this.references?.exists(registry, id) !== false) return undefined;
    const ancestor = this.unloaded.get(`${registry} ${withNamespace(id)}`);
    const reason = ancestor ? 'unloaded' : this.references.isExternal(id) ? 'external' : 'missing';
    const isKnown = this.references.isKnown(registry, id);
    return { registry, id, reason, cause: ancestor ?? `${registry} ${id}`, isKnown };
  }
}

/** An entry of a registry that the game looks up when it loads a command. */
interface NamedEntry {
  registry: string;
  id: string;
  /** Where its name ends. */
  end: number;
  isInLastCommand: boolean;
  commandStart: number;
}

type Analysis = CommandProblem | readonly NamedEntry[];

const NO_ENTRIES: readonly NamedEntry[] = [];

/**
 * Every patch verifies all commands. This remembers only what is necessary for that, so large
 * datapacks fit into the memory.
 */
const analyses = new WeakMap<CommandGrammar, Map<string, Analysis>>();

function analyze(command: string, grammar: CommandGrammar): Analysis {
  const known = analyses.get(grammar) ?? new Map<string, Analysis>();
  analyses.set(grammar, known);
  const existing = known.get(command);
  if (existing) return existing;
  const error = grammar.findError(command);
  const chain = error ? [] : (grammar.tryParse(command) ?? []);
  const entries = chain.flatMap((parts, index) =>
    parts.flatMap((argument) => {
      const context = {
        isInLastCommand: index === chain.length - 1,
        commandStart: parts[0]!.start,
      };
      return findNames(argument, command).map(({ registry, id }) => ({
        ...context,
        registry,
        id,
        end: command.indexOf(id, argument.start) + id.length,
      }));
    }),
  );
  const analysis = error
    ? { position: error.position, isIncomplete: error.isIncomplete }
    : entries.length === 0
      ? NO_ENTRIES
      : entries;
  known.set(command, analysis);
  return analysis;
}

function findNames(
  { parser, properties, start, end }: ParsedArgument,
  command: string,
): { registry: string; id: string }[] {
  if (!parser) return [];
  const text = command.slice(start, end);
  if (SELECTOR_PARSERS.has(parser)) {
    // Selectors can name tags that do not exist, but no such types.
    const types = text.includes('type') ? (parseSelector(text)?.options ?? []) : [];
    return types
      .filter(({ name, value }) => name === 'type' && /^[a-z0-9_.:/-]+$/.test(value))
      .map(({ value }) => ({ registry: 'entity_type', id: value }));
  }
  const registry =
    parser === 'minecraft:resource' || parser === 'minecraft:resource_or_tag'
      ? String(properties.registry).replace(/^minecraft:/, '')
      : LOOKED_UP_REGISTRIES[parser];
  const [id] = /^#?[a-z0-9_.:/-]*(?=$|[\s{[])/.exec(text) ?? [];
  return registry && id ? [{ registry, id }] : [];
}

/** An advancement is only loaded if all its ancestors are. Returns what each one is missing. */
function findAdvancementsWithoutParent(
  context: PatchContext,
  version: string,
): Map<string, string> {
  const parents = new Map<string, string | undefined>();
  for (const { path, id } of context.resources('advancement')) {
    const advancement = path.endsWith('.json') ? context.readJson(path) : undefined;
    const parent = isObject(advancement) ? advancement.parent : undefined;
    parents.set(id, typeof parent === 'string' ? withNamespace(parent) : undefined);
  }
  const references = References.of(context, version);
  const findMissingAncestor = (id: string): string | undefined => {
    const visited = new Set<string>();
    for (let current: string | undefined = id; current; current = parents.get(current)) {
      if (visited.has(current)) return current;
      visited.add(current);
      if (parents.has(current)) continue;
      return references?.exists('advancement', current) === false ? current : undefined;
    }
    return undefined;
  };
  return new Map(
    [...parents.keys()].flatMap((id) => {
      const ancestor = findMissingAncestor(id);
      return ancestor ? [[`advancement ${id}`, ancestor] as const] : [];
    }),
  );
}
