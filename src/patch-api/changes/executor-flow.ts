import { type Command, parseCommandLine } from '../../formats/command.ts';
import { type DataValue, isObject } from '../../formats/data.ts';
import { mapFunctionCommands } from '../../formats/function-file.ts';
import type { CommandGrammar } from '../../formats/grammar/command-grammar.ts';
import { currentDirectoryName } from '../../minecraft/registries.ts';
import { parseEmbeddedData, parseStructuredArgument } from '../command-argument.ts';
import { withNamespace, withoutDefaultNamespace } from '../identifiers.ts';
import type { PatchContext } from '../patch-context.ts';

/** Entity types, or `any` if they cannot be told. */
type Types = ReadonlySet<string> | 'any';

/** Who executes something: the executor of the function (`self`) or entities, limited by tags. */
interface Executor {
  base: 'self' | Types;
  tags: readonly string[];
}

/** What a line tells about the entities in a datapack. */
interface Facts {
  calls: { name: string; executor: Executor }[];
  tagged: { tag: string; executor: Executor }[];
}

/** A fact together with the function in which it is, because `self` depends on it. */
interface Origin {
  executor: Executor;
  owner: string;
}

const NONE: Types = new Set();
const ANY: Executor = { base: 'any', tags: [] };
const SELF: Executor = { base: 'self', tags: [] };
const PLAYER: Executor = { base: new Set(['player']), tags: [] };
const NO_FACTS: Facts = { calls: [], tagged: [] };
const IS_RELEVANT = /\bfunction\b|\btag\b|\bTags\b/;
const MENTIONED_FUNCTION = /\bfunction (#?[a-z0-9_.:/-]+)/g;

/** Datapacks consist of the same lines at every step of a migration. */
const knownFacts = new Map<string, Facts>();
const MAX_KNOWN_FACTS = 50_000;

/**
 * A command such as `data merge entity @s {Fuse:5s}` does not tell what `@s` is, but the commands
 * that call the function do: `execute as @e[type=tnt] run function a:b`. In the same way, the
 * commands that add a tag tell what `@e[tag=bomb]` selects.
 */
export class ExecutorFlow {
  private readonly context: PatchContext;
  private readonly callers = new Map<string, Origin[]>();
  private readonly tagged = new Map<string, Origin[]>();
  private readonly functionTypes = new Map<string, Types>();
  private readonly tagTypes = new Map<string, Types>();
  private readonly functionIds = new Set<string>();
  private readonly functionTags = new Map<string, string[]>();

  constructor(context: PatchContext) {
    this.context = context;
    const files = context.resources();
    for (const { registry, id, path } of files) {
      const directory = currentDirectoryName(registry);
      if (directory === 'function') this.functionIds.add(id);
      if (directory === 'tags/function' && path.endsWith('.json')) this.addFunctionTag(id, path);
    }
    for (const { registry, id, path } of files) {
      if (path.endsWith('.mcfunction')) this.observeFunction(id, context.readText(path));
      else if (path.endsWith('.json')) {
        this.observeJson(currentDirectoryName(registry), path);
      }
    }
    this.settle();
  }

  /** The types of the entity that executes a function. Undefined if nobody knows. */
  typesInFunction(id: string): readonly string[] | undefined {
    return listOf(this.functionTypes.get(id));
  }

  /** The types of entities that have all of these tags. Undefined if nobody knows. */
  typesWithTags(tags: readonly string[]): readonly string[] | undefined {
    return listOf(this.limit('any', tags));
  }

  private addFunctionTag(id: string, path: string): void {
    const json = this.context.readJson(path);
    if (!isObject(json) || !Array.isArray(json.values)) return;
    const entries = json.values.map((entry) => String(isObject(entry) ? entry.id : entry));
    this.functionTags.set(id, [...(this.functionTags.get(id) ?? []), ...entries]);
  }

  private observeFunction(id: string, source: string): void {
    if (!IS_RELEVANT.test(source)) return;
    mapFunctionCommands(
      source,
      ({ text }) => {
        const { calls, tagged } = factsOf(text, this.context.grammars);
        for (const { name, executor } of calls) this.addCall(name, { executor, owner: id });
        for (const { tag, executor } of tagged) add(this.tagged, tag, { executor, owner: id });
        return text;
      },
      { joinsLines: true },
    );
  }

  /** Functions in JSON files can run for any entity, except for rewards of advancements. */
  private observeJson(directory: string, path: string): void {
    if (directory === 'tags/function') return;
    const text = this.context.readText(path);
    if (directory === 'advancement') {
      const json = this.context.readJson(path);
      const rewards = isObject(json) && isObject(json.rewards) ? json.rewards : {};
      if (typeof rewards.function === 'string')
        this.addCall(rewards.function, { executor: PLAYER, owner: '' });
      return;
    }
    const anybody: Origin = { executor: ANY, owner: '' };
    for (const [, id] of text.matchAll(/"(#?[a-z0-9_.-]+:[a-z0-9_./-]+)"/g)) {
      if (this.functionIds.has(id!)) this.addCall(id!, anybody);
    }
    for (const [, id] of text.matchAll(MENTIONED_FUNCTION)) this.addCall(id!, anybody);
  }

  private addCall(name: string, origin: Origin): void {
    for (const id of this.functionsCalled(name)) add(this.callers, id, origin);
  }

  private functionsCalled(name: string, visited = new Set<string>()): string[] {
    if (name.includes('$(')) {
      const pattern = patternOf(withNamespace(name.replace(/^#/, '')));
      return [...this.functionIds].filter((id) => name.startsWith('#') || pattern.test(id));
    }
    if (!name.startsWith('#')) return [withNamespace(name)];
    const id = withNamespace(name.slice(1));
    if (visited.has(id)) return [];
    visited.add(id);
    return (this.functionTags.get(id) ?? []).flatMap((entry) =>
      this.functionsCalled(entry, visited),
    );
  }

  /** Functions call each other and add tags, so the types spread until nothing is new. */
  private settle(): void {
    const patterns = [...this.tagged].filter(([tag]) => tag.includes('$('));
    for (const [pattern, origins] of patterns) {
      this.tagged.delete(pattern);
      const regex = patternOf(pattern);
      for (const [tag, known] of this.tagged) if (regex.test(tag)) known.push(...origins);
    }
    let hasNews = true;
    while (hasNews) {
      hasNews = false;
      for (const [facts, results] of [
        [this.callers, this.functionTypes],
        [this.tagged, this.tagTypes],
      ] as const) {
        for (const [key, origins] of facts) {
          const before = results.get(key) ?? NONE;
          if (before === 'any') continue;
          const after = origins.reduce<Types>(
            (types, origin) => unite(types, this.resolve(origin)),
            before,
          );
          if (after !== 'any' && after.size === before.size) continue;
          results.set(key, after);
          hasNews = true;
        }
      }
    }
  }

  private resolve({ executor: { base, tags }, owner }: Origin): Types {
    return this.limit(base === 'self' ? this.executorOf(owner) : base, tags);
  }

  private executorOf(id: string): Types {
    // Nobody in the datapack calls it, so players or other datapacks do.
    return this.callers.has(id) ? (this.functionTypes.get(id) ?? NONE) : 'any';
  }

  private limit(types: Types, tags: readonly string[]): Types {
    let rest = types;
    for (const tag of tags) {
      const tagged = this.tagged.has(tag) ? (this.tagTypes.get(tag) ?? NONE) : 'any';
      if (tagged === 'any') continue;
      const known: Types = rest;
      rest = known === 'any' ? tagged : new Set([...tagged].filter((type) => known.has(type)));
    }
    return rest;
  }
}

function add(map: Map<string, Origin[]>, key: string, origin: Origin): void {
  const origins = map.get(key);
  if (origins) origins.push(origin);
  else map.set(key, [origin]);
}

function unite(left: Types, right: Types): Types {
  return left === 'any' || right === 'any' ? 'any' : new Set([...left, ...right]);
}

function listOf(types: Types | undefined): readonly string[] | undefined {
  return types === undefined || types === 'any' || types.size === 0 ? undefined : [...types].sort();
}

/** Matches what a name with macro placeholders can become. */
function patternOf(name: string): RegExp {
  const parts = name.split(/\$\(\w+\)/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`^${parts.join('.*')}$`);
}

function factsOf(line: string, grammars: readonly CommandGrammar[]): Facts {
  if (!IS_RELEVANT.test(line)) return NO_FACTS;
  let facts = knownFacts.get(line);
  if (!facts) {
    if (knownFacts.size >= MAX_KNOWN_FACTS) knownFacts.clear();
    facts = readFacts(line, grammars);
    knownFacts.set(line, facts);
  }
  return facts;
}

function readFacts(line: string, grammars: readonly CommandGrammar[]): Facts {
  const facts: Facts = { calls: [], tagged: [] };
  const understood = new Set<string>();
  let executor = SELF;
  for (const command of parseCommandLine(line, grammars).commands) {
    const { args } = command;
    switch (withoutDefaultNamespace(command.name)) {
      case 'execute':
        executor = followExecute(args, executor, (name, caller) => {
          facts.calls.push({ name, executor: caller });
          understood.add(name);
        });
        break;
      case 'function':
        facts.calls.push({ name: args[0] ?? '', executor });
        understood.add(args[0] ?? '');
        break;
      case 'schedule':
        // Nobody executes scheduled functions.
        understood.add(args[1] ?? '');
        break;
      case 'tag':
        if (args[1] === 'add') {
          facts.tagged.push({ tag: args[2] ?? '', executor: selected(args[0]!, executor) });
        }
        break;
      case 'summon':
        for (const argument of args.slice(1)) {
          readTags(
            argument,
            { base: new Set([withoutDefaultNamespace(args[0]!)]), tags: [] },
            facts,
          );
        }
        break;
      case 'data':
        if (args[1] === 'entity')
          readDataCommand(command, selected(args[2] ?? '', executor), facts);
        else for (const argument of args) readTags(argument, ANY, facts);
        break;
      default:
        for (const argument of args) if (!argument.startsWith('@')) readTags(argument, ANY, facts);
    }
  }
  // Functions in command blocks and click events can run for anybody.
  for (const [, name] of line.matchAll(MENTIONED_FUNCTION)) {
    if (!understood.has(name!)) facts.calls.push({ name: name!, executor: ANY });
  }
  return facts;
}

/** Returns who executes the command after `execute ... run`. */
function followExecute(
  args: readonly string[],
  start: Executor,
  call: (name: string, executor: Executor) => void,
): Executor {
  let executor = start;
  args.forEach((argument, index) => {
    const before = args[index - 1];
    const next = args[index + 1];
    if (next === undefined) return;
    if (argument === 'as' && before !== 'positioned' && before !== 'rotated') {
      executor = selected(next, executor);
    } else if (argument === 'on' && before !== 'store') {
      executor = ANY;
    } else if (argument === 'summon') {
      executor = { base: new Set([withoutDefaultNamespace(next)]), tags: [] };
    } else if (argument === 'entity' && before === 'if' && next.startsWith('@s')) {
      executor = selected(next, executor);
    } else if (argument === 'function' && /^(?:if|unless)$/.test(before ?? '')) {
      call(next, executor);
    }
  });
  return executor;
}

/** What a selector can find, if `self` executes the command. */
function selected(selector: string, self: Executor): Executor {
  if (!selector.startsWith('@')) {
    return /\$\(|^[0-9a-f]+(?:-[0-9a-f]+){4}$/i.test(selector) ? ANY : PLAYER;
  }
  const { head, brackets = [] } = parseStructuredArgument(selector);
  if (/^@[apr]$/.test(head)) return PLAYER;
  const values = (name: string) =>
    brackets.filter(({ key }) => key.trim() === name).map(({ value }) => value.trim());
  const type = values('type').find((value) => /^[a-z0-9_:]+$/.test(value));
  if (type) return { base: new Set([withoutDefaultNamespace(type)]), tags: [] };
  const tags = values('tag').filter((tag) => tag !== '' && !/^!|\$\(/.test(tag));
  return head === '@s' ? { base: self.base, tags: [...self.tags, ...tags] } : { base: 'any', tags };
}

function readDataCommand({ args }: Command, target: Executor, facts: Facts): void {
  const [action, , , path] = args;
  if (action === 'merge') readTags(path ?? '', target, facts);
  const value = args.at(-1) ?? '';
  if (action !== 'modify' || args.at(-2) !== 'value') return;
  if (path === 'Tags') {
    for (const [tag] of value.matchAll(/[\w.+-]+/g)) facts.tagged.push({ tag, executor: target });
  } else readTags(value, ANY, facts);
}

/** Finds `Tags` in the data of an entity, its passengers, and everything else with an `id`. */
function readTags(text: string, outermost: Executor, facts: Facts): void {
  if (!text.includes('Tags')) return;
  const data = parseEmbeddedData(parseStructuredArgument(text).data || text)?.value;
  const visit = (value: DataValue | undefined, executor: Executor): void => {
    if (Array.isArray(value)) for (const item of value) visit(item, ANY);
    if (!isObject(value)) return;
    const { id, Tags: tags } = value;
    const own: Executor =
      typeof id === 'string'
        ? { base: new Set([withoutDefaultNamespace(id)]), tags: [] }
        : executor;
    if (Array.isArray(tags)) {
      for (const tag of tags) facts.tagged.push({ tag: String(tag), executor: own });
    }
    for (const child of Object.values(value)) visit(child, ANY);
  };
  visit(data, outermost);
}
