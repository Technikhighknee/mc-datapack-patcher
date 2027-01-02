import {
  type ArgumentProperties,
  endOfWord,
  hasPlaceholder,
  readArgument,
  startOfArgument,
  type TextRules,
} from './argument-readers.ts';

/**
 * A node of the official command tree. Equal nodes are shared between all versions, which makes
 * the trees of every release small enough for a website.
 */
export type GrammarNode = readonly [
  kind: 'r' | 'l' | 'a',
  parser: string | 0,
  properties: ArgumentProperties | 0,
  isExecutable: 0 | 1,
  /** The name of the command whose arguments follow. */
  redirect: string | 0,
  children: readonly (readonly [name: string, node: number])[],
];

export interface GrammarData {
  nodes: readonly GrammarNode[];
  /** The root node of each version. */
  versions: Readonly<Record<string, number>>;
}

/** An argument or keyword of a command, as the game understands it. */
export interface ParsedArgument {
  /** The name of the argument in the official command tree, or the keyword itself. */
  name: string;
  /** The official parser, e.g. `minecraft:item_stack`. Undefined for keywords. */
  parser: string | undefined;
  properties: ArgumentProperties;
  start: number;
  end: number;
  /** Whether the argument is the rest of the line, such as the message of `/say`. */
  isFreeText: boolean;
}

/** A command and its arguments. `execute ... run` is followed by another command. */
export type ParsedCommand = ParsedArgument[];

export class CommandSyntaxError extends Error {
  override name = 'CommandSyntaxError';
  readonly position: number;
  /** Whether everything is correct, but the command ends too early, as in `execute as @a run`. */
  readonly isIncomplete: boolean;

  constructor(message: string, position: number, isIncomplete: boolean) {
    super(message);
    this.position = position;
    this.isIncomplete = isIncomplete;
  }
}

/** How many further arguments or keywords one placeholder can contain. */
const MAX_INSERTED_WORDS = 3;

const NO_PROPERTIES: ArgumentProperties = {};

/** Every operation looks at every command. The cache is emptied when it is full. */
const MAX_CACHED_COMMANDS = 50_000;

function isFreeText(parser: string | 0, properties: ArgumentProperties | 0): boolean {
  return (
    parser === 'minecraft:message' ||
    parser === 'minecraft:greedy_string' ||
    (parser === 'brigadier:string' && properties !== 0 && properties.type === 'greedy')
  );
}

/** The complete grammar of the commands in one Minecraft version. */
export class CommandGrammar {
  private readonly nodes: readonly GrammarNode[];
  private readonly root: number;
  private readonly isBeforeComponents: boolean;
  private readonly textRules: TextRules;
  private limits: readonly number[] | undefined;
  private readonly cache = new Map<string, ParsedCommand[] | CommandSyntaxError>();

  constructor(nodes: readonly GrammarNode[], root: number, textRules: TextRules) {
    this.nodes = nodes;
    this.root = root;
    this.textRules = textRules;
    // Structured particles and inline loot arrived together in 1.20.5.
    this.isBeforeComponents = !this.hasCommandWithParser('minecraft:loot_modifier');
  }

  /** Two versions with the same grammar accept the same commands. */
  isSameAs(other: CommandGrammar): boolean {
    return this.nodes === other.nodes && this.root === other.root;
  }

  hasCommand(name: string): boolean {
    const literal = name.replace(/^minecraft:/, '');
    return this.nodes[this.root]![5].some(([command]) => command === literal);
  }

  /** Parses a command chain, or returns undefined if the game would reject it. */
  tryParse(text: string): ParsedCommand[] | undefined {
    const result = this.parseCached(text);
    return result instanceof CommandSyntaxError ? undefined : result;
  }

  /** Explains why the game would reject a command, or returns undefined if it is valid. */
  findError(text: string): CommandSyntaxError | undefined {
    const result = this.parseCached(text);
    return result instanceof CommandSyntaxError ? result : undefined;
  }

  /**
   * Replaces a number above the limit of its argument with the limit. Returns undefined if that is
   * not the reason why the game rejects the command.
   */
  limitNumber(text: string): { text: string; number: string; limit: number } | undefined {
    const position = this.findError(text)?.position;
    const number =
      position === undefined ? undefined : /^\d+(?:\.\d+)?(?=\s|$)/.exec(text.slice(position))?.[0];
    if (position === undefined || number === undefined) return undefined;
    this.limits ??= [
      ...new Set(
        this.nodes.flatMap(([, , properties]) =>
          properties !== 0 && typeof properties.max === 'number' ? [properties.max] : [],
        ),
      ),
    ].sort((left, right) => right - left);
    // The highest accepted one is the limit of the argument, because it rejects higher ones.
    for (const limit of this.limits) {
      if (limit >= Number(number) || limit <= 0) continue;
      const limited = text.slice(0, position) + limit + text.slice(position + number.length);
      if (!this.findError(limited)) return { text: limited, number, limit };
    }
    return undefined;
  }

  private parseCached(text: string): ParsedCommand[] | CommandSyntaxError {
    const cached = this.cache.get(text);
    if (cached) return cached;
    const result = this.parse(text);
    if (this.cache.size >= MAX_CACHED_COMMANDS) this.cache.clear();
    this.cache.set(text, result);
    return result;
  }

  /** Parses a command chain without a leading slash. Macro placeholders match any argument. */
  private parse(text: string): ParsedCommand[] | CommandSyntaxError {
    let furthest = 0;
    let isIncomplete = false;

    const follow = (node: number, position: number): ParsedCommand[] | undefined => {
      furthest = Math.max(furthest, position);
      const end = endOfWord(text, position);
      const word = text.slice(position, end);
      const children = this.nodes[node]![5];
      const keyword = children.find(
        ([name, child]) => this.nodes[child]![0] === 'l' && name === word,
      );
      // Like the game, prefer keywords and only then try arguments.
      const candidates = keyword ? [keyword] : children;
      for (const [name, child] of candidates) {
        const [kind, parser, properties] = this.nodes[child]!;
        const isArgument = kind === 'a';
        if (!isArgument && name !== word && !hasPlaceholder(word)) continue;
        const start = isArgument ? startOfArgument(parser as string, text, position) : position;
        const ends = isArgument
          ? readArgument(parser as string, {
              text,
              start,
              properties: properties || NO_PROPERTIES,
              isBeforeComponents: this.isBeforeComponents,
              textRules: this.textRules,
            })
          : [end];
        for (const argumentEnd of ends) {
          const rest = continueAfter(child, argumentEnd);
          if (!rest) continue;
          const [first = [], ...others] = rest;
          const argument: ParsedArgument = {
            name,
            parser: parser || undefined,
            properties: properties || NO_PROPERTIES,
            start,
            end: argumentEnd,
            isFreeText: isFreeText(parser, properties),
          };
          return this.startsCommand(child)
            ? [[argument], ...rest]
            : [[argument, ...first], ...others];
        }
      }
      // A placeholder can also insert several words, as in `execute $(target) run say hi`.
      if (!/^\$\(\w+\)$/.test(word)) return undefined;
      const rest = children
        .map(([, child]) => skipInserted(child, end, MAX_INSERTED_WORDS))
        .find((found) => found !== undefined);
      const inserted = { parser: undefined, properties: NO_PROPERTIES, isFreeText: false };
      const argument = { ...inserted, name: word, start: position, end };
      return rest && [[argument, ...(rest[0] ?? [])], ...rest.slice(1)];
    };

    /** Continues at the same position after one or more further parts of the command. */
    const skipInserted = (
      node: number,
      end: number,
      count: number,
    ): ParsedCommand[] | undefined => {
      if (this.startsCommand(node)) return undefined;
      for (const [, child] of this.nodes[this.next(node)]![5]) {
        const rest =
          continueAfter(child, end) ??
          (count > 1 ? skipInserted(child, end, count - 1) : undefined);
        if (rest) return rest;
      }
      return undefined;
    };

    const continueAfter = (node: number, end: number): ParsedCommand[] | undefined => {
      furthest = Math.max(furthest, end);
      const [, , , isExecutable] = this.nodes[node]!;
      if (end === text.length) {
        if (isExecutable) return [];
        isIncomplete = true;
        return undefined;
      }
      if (text[end] !== ' ') return undefined;
      return follow(this.next(node), end + 1);
    };

    const commands = follow(this.root, 0);
    return (
      commands ?? new CommandSyntaxError('unknown or incomplete command', furthest, isIncomplete)
    );
  }

  /** Whether a node is the `run` of `execute` or `return`, which is followed by any command. */
  private startsCommand(node: number): boolean {
    const [kind, , , isExecutable, redirect, children] = this.nodes[node]!;
    return kind === 'l' && !isExecutable && redirect === 0 && children.length === 0;
  }

  private next(node: number): number {
    if (this.startsCommand(node)) return this.root;
    const redirect = this.nodes[node]![4];
    if (redirect === 0) return node;
    return this.nodes[this.root]![5].find(([name]) => name === redirect)![1];
  }

  private hasCommandWithParser(parser: string): boolean {
    const visited = new Set<number>();
    const visit = (node: number): boolean => {
      if (visited.has(node)) return false;
      visited.add(node);
      return (
        this.nodes[node]![1] === parser || this.nodes[node]![5].some(([, child]) => visit(child))
      );
    };
    return visit(this.root);
  }
}
