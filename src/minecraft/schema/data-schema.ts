import { type DataObject, type DataValue, isObject, Literal } from '../../formats/data.ts';
import type { SchemaData, SchemaField, SchemaIndex, SchemaType } from './schema-types.ts';

/** What the schema knows about a value and everything inside it. */
export interface TypedValue {
  value: DataValue;
  /** Names of the types that describe this value, e.g. `ItemStack`, from outer to inner. */
  types: readonly string[];
  /** The registry that this string refers to, e.g. `item` or `attribute`. */
  registry?: string;
  /** Whether the string can name a tag. See {@link SchemaType}. */
  tags?: SchemaType['tags'];
  isCommand?: boolean;
  /**
   * Whether the game does not define this value: custom data, or properties it does not know.
   * They belong to the author of the datapack and must not be changed by their name.
   */
  isOpaque: boolean;
  children: ReadonlyMap<string | number, TypedValue>;
}

export interface SchemaProblem {
  /** Properties and indexes that lead to the value. */
  path: readonly (string | number)[];
  message: string;
}

interface Match {
  typed: TypedValue;
  problems: SchemaProblem[];
  /** Higher values mean that the value has less in common with the type. */
  cost: number;
}

/** Where a value is located, because types can depend on neighboring values. */
interface Scope {
  /** The objects that contain the value, innermost last. */
  objects: readonly DataObject[];
  key?: string;
  parameters: ReadonlyMap<string, { type: SchemaType; scope: Scope }>;
}

interface Resolved {
  type: SchemaType;
  scope: Scope;
  names: readonly string[];
  /** Properties of references, such as the registry, apply to the type they refer to. */
  inherited: Pick<SchemaType, 'registry' | 'tags' | 'isCommand'>;
}

const WRONG_KIND = 100;
const WRONG_LITERAL = 20;
const ROOT: Scope = { objects: [], parameters: new Map() };
const MAX_DEPTH = 64;

/** Until then, the game also read `"true"` as a boolean and `1` as text in many files. */
const FIRST_STRICT_VERSION = '1.20.3';

/** The schema describes older versions only in part. */
const FIRST_DESCRIBED_VERSION = '1.15';

/** Describes the data of one Minecraft version. */
export class DataSchema {
  private readonly data: SchemaData;
  private readonly version: readonly number[];
  private readonly isLenient: boolean;

  constructor(data: SchemaData, version: string) {
    this.data = data;
    this.version = parseVersion(version);
    this.isLenient = compareVersions(this.version, parseVersion(FIRST_STRICT_VERSION)) < 0;
  }

  /** The type of an entry in a table, e.g. `('minecraft:entity', 'zombie')`. */
  entry(table: string, key: string): SchemaType {
    return { kind: 'dispatcher', table, indices: [key] };
  }

  hasEntry(table: string, key: string): boolean {
    const entry = this.data.tables[table]?.[withoutNamespace(key)];
    return entry !== undefined && this.isActive(entry);
  }

  /** A named type, e.g. `::java::world::item::ItemStack`. */
  type(path: string): SchemaType {
    if (!this.data.types[path]) throw new Error(`The schema has no type ${path}`);
    return { kind: 'reference', path };
  }

  /** Finds out what every part of a value means and what the game cannot read. */
  check(value: DataValue, type: SchemaType): { typed: TypedValue; problems: SchemaProblem[] } {
    const { typed, problems } = this.match(value, type, ROOT, 0);
    const isDescribed = compareVersions(this.version, parseVersion(FIRST_DESCRIBED_VERSION)) >= 0;
    return { typed, problems: isDescribed ? problems : [] };
  }

  private isActive({ since, until }: { since?: string; until?: string }): boolean {
    return (
      (since === undefined || compareVersions(this.version, parseVersion(since)) >= 0) &&
      (until === undefined || compareVersions(this.version, parseVersion(until)) < 0)
    );
  }

  private match(value: DataValue, type: SchemaType, scope: Scope, depth: number): Match {
    if (depth > MAX_DEPTH) return accept(value, [], true);
    const candidates = this.resolve(type, scope);
    if (candidates.length === 0) return accept(value, [], true);
    let best: Match | undefined;
    for (const candidate of candidates) {
      const match = this.matchResolved(value, candidate, depth);
      if (!best || match.cost < best.cost) best = match;
      if (best.cost === 0) break;
    }
    return best!;
  }

  /** Follows references, selects table entries and expands unions into all active alternatives. */
  private resolve(
    type: SchemaType,
    scope: Scope,
    names: readonly string[] = [],
    inherited: Resolved['inherited'] = {},
  ): Resolved[] {
    if (!this.isActive(type) || names.length > MAX_DEPTH) return [];
    const attributes = {
      ...inherited,
      ...(type.registry !== undefined && { registry: type.registry, tags: type.tags }),
      ...(type.isCommand && { isCommand: true }),
    };
    switch (type.kind) {
      case 'union':
        return type.members.flatMap((member) => this.resolve(member, scope, names, attributes));
      case 'reference': {
        const parameter = scope.parameters.get(type.path);
        if (parameter) {
          const inner = { ...scope, parameters: parameter.scope.parameters };
          return this.resolve(parameter.type, inner, names, attributes);
        }
        const target = this.data.types[type.path];
        if (!target) return [];
        return this.resolve(target, scope, [...names, shortName(type.path)], attributes);
      }
      case 'concrete': {
        if (type.child.kind !== 'reference')
          return this.resolve(type.child, scope, names, attributes);
        const target = this.data.types[type.child.path];
        if (target?.kind !== 'template') return this.resolve(type.child, scope, names, attributes);
        const parameters = new Map(
          target.parameters.map(
            (path, index) => [path, { type: type.args[index]!, scope }] as const,
          ),
        );
        const inner = { ...scope, parameters };
        return this.resolve(
          target.child,
          inner,
          [...names, shortName(type.child.path)],
          attributes,
        );
      }
      case 'template':
        return this.resolve(type.child, scope, names, attributes);
      case 'dispatcher':
        return type.indices.flatMap((index) =>
          this.select(this.data.tables[type.table] ?? {}, index, scope).flatMap((entry) =>
            this.resolve(entry, scope, names, attributes),
          ),
        );
      case 'indexed':
        return this.resolve(type.child, scope, names, attributes).flatMap((resolved) => {
          if (resolved.type.kind !== 'struct') return [];
          const fields = resolved.type.fields.filter(
            (field) => 'key' in field && this.isActive(field),
          ) as (SchemaField & { key: string | SchemaType; type: SchemaType })[];
          const named = Object.fromEntries(
            fields.flatMap(({ key, type }) => (typeof key === 'string' ? [[key, type]] : [])),
          );
          // A struct such as `{[string]: string}` describes every key.
          const others = fields.flatMap(({ key, type }) => (typeof key === 'string' ? [] : [type]));
          return type.indices
            .flatMap((index) => {
              const selected = this.select(named, index, scope);
              return selected.length > 0 ? selected : others;
            })
            .flatMap((entry) => this.resolve(entry, resolved.scope, names, attributes));
        });
      default:
        return [{ type, scope, names, inherited: attributes }];
    }
  }

  private select(
    table: Record<string, SchemaType>,
    index: SchemaIndex,
    scope: Scope,
  ): SchemaType[] {
    const key = typeof index === 'string' ? index : readAccessor(index, scope);
    if (key === '%fallback') return Object.values(table);
    const entry =
      key === undefined
        ? (table['%none'] ?? table['%unknown'])
        : (table[withoutNamespace(key)] ?? table['%unknown']);
    return entry ? [entry] : [];
  }

  private matchResolved(value: DataValue, resolved: Resolved, depth: number): Match {
    const { type, scope, names, inherited } = resolved;
    const reject = (message: string, cost: number): Match => ({
      typed: { value, types: names, isOpaque: false, children: new Map() },
      problems: [{ path: [], message }],
      cost,
    });
    const acceptAs = (children?: Map<string | number, TypedValue>): Match => ({
      typed: {
        value,
        types: names,
        isOpaque: false,
        children: children ?? new Map(),
        ...(typeof value === 'string' && inherited),
      },
      problems: [],
      cost: 0,
    });
    if (isPlaceholder(value)) return acceptAs();

    switch (type.kind) {
      case 'any':
        return accept(value, names, true);
      case 'string':
        return typeof value === 'string' || (this.isLenient && isScalar(value))
          ? acceptAs()
          : reject('must be text', WRONG_KIND);
      case 'boolean':
        return typeof value === 'boolean' ||
          isNumeric(value) ||
          (this.isLenient && /^(?:true|false)$/i.test(String(value)))
          ? acceptAs()
          : reject('must be true or false', WRONG_KIND);
      case 'number':
        return isNumeric(value) || typeof value === 'boolean'
          ? acceptAs()
          : reject('must be a number', WRONG_KIND);
      case 'literal':
        return isSameLiteral(value, type.value)
          ? acceptAs()
          : reject(
              `must be \`${type.value}\``,
              typeof value === typeof type.value ? WRONG_LITERAL : WRONG_KIND,
            );
      case 'enum': {
        if (type.values.some((allowed) => isSameLiteral(value, allowed))) return acceptAs();
        const isText = typeof value === 'string';
        return reject(
          isText ? `\`${value}\` is not one of the allowed values` : 'has the wrong type',
          isText ? WRONG_LITERAL : WRONG_KIND,
        );
      }
      case 'list': {
        if (value instanceof Literal && /^\[[BIL];/.test(value.text)) return acceptAs();
        if (!Array.isArray(value)) return reject('must be a list', WRONG_KIND);
        const match = this.combine(
          value,
          names,
          value.map((item, index) => [index, this.match(item, type.item, scope, depth + 1)]),
        );
        const { min = 0, max = Infinity } = type;
        if (value.length >= min && value.length <= max) return match;
        const size = value.length < min ? `at least ${min}` : `at most ${max}`;
        return withProblem(match, `must have ${size} entries`);
      }
      case 'tuple':
        if (!Array.isArray(value)) return reject('must be a list', WRONG_KIND);
        if (value.length !== type.items.length)
          return reject(`must have ${type.items.length} entries`, WRONG_LITERAL);
        return this.combine(
          value,
          names,
          value.map((item, index) => [
            index,
            this.match(item, type.items[index]!, scope, depth + 1),
          ]),
        );
      case 'struct':
        return isObject(value)
          ? this.matchStruct(value, type.fields, resolved, depth)
          : reject('must be an object', WRONG_KIND);
      default:
        return accept(value, names, true);
    }
  }

  private matchStruct(
    value: DataObject,
    fields: readonly SchemaField[],
    { scope, names }: Resolved,
    depth: number,
  ): Match {
    const inner: Scope = { objects: [...scope.objects, value], parameters: scope.parameters };
    const allNames = new Set(names);
    const properties = this.collectFields(fields, inner, allNames);
    const children: [string, Match][] = [];
    const missing: string[] = [];
    for (const [key, { type, optional, scope: fieldScope }] of properties.named) {
      const child = value[key];
      if (child !== undefined) {
        children.push([key, this.match(child, type, { ...fieldScope, key }, depth + 1)]);
      } else if (!optional) missing.push(key);
    }
    for (const [key, child] of Object.entries(value)) {
      if (child === undefined || properties.named.has(key)) continue;
      const dynamic = properties.dynamic.find(
        (field) =>
          this.match(key, field.key, { ...field.scope, key }, depth + 1).cost === 0 &&
          this.acceptsKey(key, field.key),
      );
      children.push([
        key,
        dynamic
          ? this.match(child, dynamic.type, { ...dynamic.scope, key }, depth + 1)
          : accept(child, [], true),
      ]);
    }
    const match = this.combine(value, [...allNames], children);
    return missing.reduce((result, key) => withProblem(result, `\`${key}\` is missing`), match);
  }

  /** Keys that start with `!` remove a component and belong to a field of their own. */
  private acceptsKey(key: string, type: SchemaType): boolean {
    const isRemoval = key.startsWith('!');
    return type.kind !== 'string' || type.registry !== 'data_component_type' || isRemoval;
  }

  /** Later fields replace earlier ones with the same name, as in the schema language. */
  private collectFields(fields: readonly SchemaField[], scope: Scope, names: Set<string>) {
    const named = new Map<string, { type: SchemaType; optional: boolean; scope: Scope }>();
    const dynamic: { key: SchemaType; type: SchemaType; scope: Scope }[] = [];
    const add = (current: readonly SchemaField[], currentScope: Scope) => {
      for (const field of current) {
        if (!this.isActive(field)) continue;
        if ('spread' in field) {
          for (const resolved of this.resolve(field.spread, currentScope)) {
            for (const name of resolved.names) names.add(name);
            if (resolved.type.kind === 'struct') {
              add(resolved.type.fields, { ...resolved.scope, objects: scope.objects });
            }
          }
        } else if (typeof field.key === 'string') {
          named.set(field.key, {
            type: field.type,
            optional: field.optional ?? false,
            scope: currentScope,
          });
        } else if (field.key.kind === 'literal') {
          named.set(String(field.key.value), {
            type: field.type,
            optional: field.optional ?? false,
            scope: currentScope,
          });
        } else dynamic.push({ key: field.key, type: field.type, scope: currentScope });
      }
    };
    add(fields, scope);
    return { named, dynamic };
  }

  private combine(
    value: DataValue,
    types: readonly string[],
    children: [string | number, Match][],
  ): Match {
    return {
      typed: {
        value,
        types,
        isOpaque: false,
        children: new Map(children.map(([key, match]) => [key, match.typed])),
      },
      problems: children.flatMap(([key, match]) =>
        match.problems.map((problem) => ({ ...problem, path: [key, ...problem.path] })),
      ),
      // An object with many mistakes is still more like another object than like a number.
      cost: limitCost(children.reduce((sum, [, match]) => sum + match.cost, 0)),
    };
  }
}

function accept(value: DataValue, types: readonly string[], isOpaque: boolean): Match {
  return { typed: { value, types, isOpaque, children: new Map() }, problems: [], cost: 0 };
}

function withProblem(match: Match, message: string): Match {
  return {
    ...match,
    problems: [...match.problems, { path: [], message }],
    cost: limitCost(match.cost + WRONG_LITERAL),
  };
}

function readAccessor(accessor: Exclude<SchemaIndex, string>, scope: Scope): string | undefined {
  let level = scope.objects.length - 1;
  let current: DataValue | undefined = scope.objects[level];
  for (const step of accessor) {
    if (typeof step === 'string') current = isObject(current) ? current[step] : undefined;
    else if (step.keyword === 'key') current = scope.key;
    else current = scope.objects[--level];
  }
  return typeof current === 'string' || typeof current === 'number' || typeof current === 'boolean'
    ? String(current)
    : undefined;
}

function isPlaceholder(value: DataValue): boolean {
  const text = value instanceof Literal ? value.text : value;
  return typeof text === 'string' && /\$\(\w+\)/.test(text);
}

function limitCost(cost: number): number {
  return Math.min(cost, WRONG_KIND - 1);
}

function isScalar(value: DataValue): boolean {
  return typeof value === 'boolean' || isNumeric(value);
}

function isNumeric(value: DataValue): boolean {
  return typeof value === 'number' || (value instanceof Literal && !value.text.startsWith('['));
}

function isSameLiteral(value: DataValue, expected: string | number | boolean): boolean {
  if (typeof expected === 'string') {
    return typeof value === 'string' && withoutNamespace(value) === withoutNamespace(expected);
  }
  if (value instanceof Literal) return Number.parseFloat(value.text) === Number(expected);
  return Number(value) === Number(expected) && typeof value !== 'string';
}

function shortName(path: string): string {
  return path.slice(path.lastIndexOf('::') + 2);
}

function withoutNamespace(id: string): string {
  return id.replace(/^minecraft:/, '');
}

function parseVersion(version: string): number[] {
  return version.split('.').map(Number);
}

function compareVersions(left: readonly number[], right: readonly number[]): number {
  for (let index = 0; index < 3; index++) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}
