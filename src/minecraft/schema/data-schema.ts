import { type DataObject, type DataValue, isObject, Literal } from '../../formats/data.ts';
import { parseSnbt } from '../../formats/snbt.ts';
import type {
  NumberSize,
  SchemaData,
  SchemaField,
  SchemaIndex,
  SchemaType,
  StringContent,
} from './schema-types.ts';

function isSnbt(text: string): boolean {
  try {
    parseSnbt(text);
    return true;
  } catch {
    return false;
  }
}

/** What the schema knows about a value and everything inside it. */
export interface TypedValue {
  value: DataValue;
  /**
   * Names of the types that describe this value, from outer to inner: types of the schema, e.g.
   * `ItemStack`, and entries of tables, e.g. `entity/zombie`.
   */
  types: readonly string[];
  /** The types of every possibility, if the data does not tell which one it is. */
  alternatives?: readonly (readonly string[])[];
  /** The registry that this string refers to, e.g. `item` or `attribute`. */
  registry?: string;
  /** Whether the string can name a tag. See {@link SchemaType}. */
  tags?: SchemaType['tags'];
  /** Entries of the registry that are not allowed here. */
  excluded?: SchemaType['excluded'];
  holds?: { format: StringContent['format']; place?: DataPlace };
  /**
   * What the game expects instead of this value. Older versions accepted some values of another
   * kind, such as `"true"` for a boolean.
   */
  expected?: 'boolean' | 'string';
  /** The registries that the keys of this object refer to. */
  keyRegistries?: ReadonlyMap<string, string>;
  /**
   * Whether the game does not define this value: custom data, or properties it does not know.
   * They belong to the author of the datapack and must not be changed by their name.
   */
  isOpaque: boolean;
  /** Whether the value belongs to a property that the game does not know and ignores. */
  isIgnored?: true;
  children: ReadonlyMap<string | number, TypedValue>;
}

export interface SchemaProblem {
  /** Properties and indexes that lead to the value. */
  path: readonly (string | number)[];
  message: string;
}

/** Where data is located: its type, and what is known about the data around it. */
export interface DataPlace {
  type: SchemaType;
  scope: Scope;
}

interface Match {
  typed: TypedValue;
  problems: SchemaProblem[];
  /** Higher values mean that the value has less in common with the type. */
  cost: number;
  /** Whether text in it looks like other content, but the type does not say so. */
  isPlain?: boolean;
  /**
   * Hints that another type is meant, although the game accepts the value: properties it ignores,
   * and values of another kind that it tolerates. Decides between types of the same cost.
   */
  doubt?: number;
}

/** Where a value is located, because types can depend on neighboring values. */
interface Scope {
  /** The objects that contain the value, innermost last. */
  objects: readonly DataObject[];
  key?: string;
  parameters: ReadonlyMap<string, DataPlace>;
  /** Whether the surrounding data is unknown, so types that depend on it can be any of them. */
  isPartial?: boolean;
}

interface Resolved {
  type: SchemaType;
  scope: Scope;
  names: readonly string[];
  /** Properties of references, such as the registry, apply to the type they refer to. */
  inherited: Pick<TypedValue, 'registry' | 'tags' | 'excluded' | 'holds'>;
}

const WRONG_KIND = 100;
const WRONG_LITERAL = 20;
const IGNORED = 1000;
const TOLERATED = 1;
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

  /** The short names of all types that this version uses, e.g. `ItemStack`. */
  typeNames(): ReadonlySet<string> {
    const names = new Set<string>();
    const visited = new Set<string>();
    const visit = (part: unknown): void => {
      if (typeof part !== 'object' || part === null) return;
      if (!this.isActive(part)) return;
      const { kind, path } = part as { kind?: string; path?: string };
      if (kind === 'reference' && path !== undefined && !visited.has(path)) {
        visited.add(path);
        names.add(path.slice(path.lastIndexOf(':') + 1));
        visit(this.data.types[path]);
      }
      for (const child of Object.values(part)) visit(child);
    };
    visit(this.data.tables);
    return names;
  }

  /** Finds out what every part of a value means and what the game cannot read. */
  check(value: DataValue, type: SchemaType): { typed: TypedValue; problems: SchemaProblem[] } {
    const { typed, problems } = this.match(value, type, ROOT, 0);
    const isDescribed = compareVersions(this.version, parseVersion(FIRST_DESCRIBED_VERSION)) >= 0;
    return { typed, problems: isDescribed ? problems : [] };
  }

  /** Like {@link check} for data that is located anywhere. */
  describe(value: DataValue, { type, scope }: DataPlace): TypedValue {
    return this.match(value, type, scope, 0).typed;
  }

  /** The content of the files in a directory, e.g. `loot_table`. */
  placeOfFile(directory: string): DataPlace {
    return { type: this.entry('minecraft:resource', directory), scope: ROOT };
  }

  /** Equal places share one object, so what is known about their types is found again. */
  private readonly places = new Map<string, DataPlace>();

  /** The data of an entry in a table, e.g. of an entity. Without a key, it can be any entry. */
  placeOf(table: string, key = '%fallback'): DataPlace {
    const name = `${table} ${key}`;
    const place = this.places.get(name) ?? {
      type: this.entry(table, key),
      scope: { ...ROOT, isPartial: true },
    };
    this.places.set(name, place);
    return place;
  }

  placeOfType(path: string): DataPlace {
    return { type: this.type(path), scope: { ...ROOT, isPartial: true } };
  }

  /** One place for data that can belong to any of several places. */
  anyOf(places: readonly DataPlace[]): DataPlace | undefined {
    const [first] = places;
    if (!first || places.length === 1) return first;
    return { ...first, type: unionOf(places.map(({ type }) => type)) };
  }

  /** Whether data at these places is text or something else. Empty if the game allows anything. */
  valueKinds(places: readonly DataPlace[]): ('text' | 'other')[] {
    const types = places.flatMap(({ type, scope }) => this.resolve(type, scope));
    if (types.some(({ type }) => type.kind === 'any')) return [];
    // Text components can be objects, but they are shown as text.
    if (types.some(({ names }) => names.includes('TextObject'))) return ['text'];
    const kinds = types.map(({ type }) => {
      const isText =
        type.kind === 'string' ||
        (type.kind === 'literal' && typeof type.value === 'string') ||
        (type.kind === 'enum' && type.values.every((value) => typeof value === 'string'));
      return isText ? 'text' : 'other';
    });
    return [...new Set(kinds)];
  }

  /**
   * Follows one step of a data path. Only objects that have the property are possible, so a
   * property can reveal what an unknown object is.
   */
  follow(
    places: readonly DataPlace[],
    step: string | number,
  ): { owners: (readonly string[])[]; places: DataPlace[]; keyRegistry?: string | undefined } {
    if (typeof step === 'number') {
      const lists = places.flatMap(({ type, scope }) => this.resolve(type, scope));
      const items = lists.flatMap(({ type, scope }) =>
        type.kind === 'list'
          ? [{ type: type.item, scope }]
          : type.kind === 'tuple'
            ? type.items.map((item) => ({ type: item, scope }))
            : [],
      );
      return { owners: [], places: distinctPlaces(items) };
    }
    const structs = this.structsAt(places);
    const owners = structs.filter(({ fields }) => fields.has(step));
    if (owners.length === 0) {
      const entries = this.followEntry(structs, step);
      if (entries) return entries;
      // Items accept any property, which then belongs to the author of the datapack.
      const open = structs.filter(({ acceptsAnyKey }) => acceptsAnyKey);
      return { owners: open.map(({ names }) => names), places: [] };
    }
    return {
      owners: owners.map(({ names }) => names),
      places: distinctPlaces(
        owners.map(({ fields }) => {
          const { type, scope } = fields.get(step)!;
          return { type, scope: { ...scope, key: step } };
        }),
      ),
    };
  }

  /**
   * Follows a property that is named after an entry of a registry, e.g. an item component, or after
   * one of several words, e.g. an equipment slot.
   */
  private followEntry(structs: readonly KnownStruct[], key: string) {
    const owners: (readonly string[])[] = [];
    const places: DataPlace[] = [];
    let keyRegistry: string | undefined;
    for (const { names, entries } of structs) {
      for (const entry of entries) {
        const scope = { ...entry.scope, key };
        const { typed, cost } = this.match(key, entry.key, scope, 0);
        if (cost > 0 || !this.acceptsKey(key, entry.key)) continue;
        const isWord = this.resolve(entry.key, scope).every(({ type }) => type.kind === 'enum');
        if (!typed.registry && !isWord) continue;
        owners.push(names);
        places.push({ type: entry.type, scope });
        keyRegistry = typed.registry;
        break;
      }
    }
    return owners.length === 0
      ? undefined
      : { owners, places: distinctPlaces(places), keyRegistry };
  }

  /** Whether a place holds a list or an object. Undefined for other and for mixed values. */
  shapeOf(
    places: readonly DataPlace[],
  ): { isList: true } | { isList: false; properties: string[] } | undefined {
    const kinds = new Set(
      places.flatMap(({ type, scope }) => this.resolve(type, scope).map(({ type }) => type.kind)),
    );
    if (kinds.size !== 1) return undefined;
    if (kinds.has('list')) return { isList: true };
    if (!kinds.has('struct')) return undefined;
    const properties = new Set(this.structsAt(places).flatMap(({ fields }) => [...fields.keys()]));
    return { isList: false, properties: [...properties] };
  }

  /** What was found out about objects, and which surrounding data it depends on. */
  private readonly structs = new Map<string, { reads: Read[]; structs: FoundStruct[] }[]>();
  /** The surrounding data that was looked at since this was set. */
  private reads: Read[] | undefined;

  /** All objects that are possible at a place, with the properties they can have. */
  private structsAt(places: readonly DataPlace[], value: DataObject = {}): KnownStruct[] {
    return places.flatMap((place) => {
      const { type, scope } = place;
      // The entries of a whole table do not depend on the object.
      const isTable = type.kind === 'dispatcher' && type.indices.every((index) => !isPath(index));
      const relevant = isTable ? {} : value;
      const objects = [...scope.objects, relevant];
      const bind = (structs: readonly FoundStruct[]) =>
        structs.map((struct) => ({
          ...struct,
          fields: new Fields(struct.fields, objects),
          entries: struct.entries.map((entry) => ({
            ...entry,
            scope: { ...entry.scope, objects },
          })),
        }));
      const key = `${idOf(type)} ${scope.key} ${scope.isPartial ?? false} ${describeParameters(scope)}`;
      const known = this.structs.get(key) ?? [];
      this.structs.set(key, known);
      const same = known.find(({ reads }) =>
        reads.every(({ index, distance, name }) => {
          const visible = distance === 0 ? objects : objects.slice(0, -distance);
          return readAccessor(index, { ...scope, objects: visible }) === name;
        }),
      );
      if (same) return bind(same.structs);
      this.reads = [];
      const structs = this.findStructs(place, relevant);
      const reads = this.reads.map((read) => ({
        ...read,
        distance: objects.length - read.distance,
      }));
      this.reads = undefined;
      known.push({ reads, structs });
      return bind(structs);
    });
  }

  private findStructs({ type, scope }: DataPlace, value: DataObject): FoundStruct[] {
    return this.resolve(type, scope).flatMap((resolved) => {
      if (resolved.type.kind !== 'struct') return [];
      const { fields } = resolved.type;
      const inner = { ...resolved.scope, objects: [...resolved.scope.objects, value] };
      // For example `{id, ...data of the entity}` is a different object for every entity.
      const variable = fields.find(
        (field) => 'spread' in field && this.resolve(field.spread, inner).length > 1,
      );
      const variants = variable && 'spread' in variable && this.resolve(variable.spread, inner);
      return (variants || [undefined]).map((variant) => {
        const names = new Set(resolved.names);
        const choice = variable && variant && { field: variable, variant };
        const { named, dynamic } = this.collectFields(fields, inner, names, choice);
        const acceptsAnyKey = dynamic.some(
          ({ key, type }) => key.kind === 'string' && !key.registry && type.kind === 'any',
        );
        return { names: [...names], fields: named, entries: dynamic, acceptsAnyKey };
      });
    });
  }

  private readonly activity = new Map<string, number>();

  /** Compares the version with a limit in the schema. */
  private compareTo(limit: string): number {
    const known = this.activity.get(limit) ?? compareVersions(this.version, parseVersion(limit));
    this.activity.set(limit, known);
    return known;
  }

  private isActive({ since, until }: { since?: string; until?: string }): boolean {
    return (
      (since === undefined || this.compareTo(since) >= 0) &&
      (until === undefined || this.compareTo(until) < 0)
    );
  }

  private match(value: DataValue, type: SchemaType, scope: Scope, depth: number): Match {
    if (depth > MAX_DEPTH) return accept(value, [], true);
    if (scope.isPartial && isObject(value)) {
      const match = this.matchPartial(value, type, scope, depth);
      if (match) return match;
    }
    const candidates = this.resolve(type, scope);
    if (candidates.length === 0) return accept(value, [], true);
    let best: Match | undefined;
    for (const candidate of candidates) {
      const match = this.matchResolved(value, candidate, depth);
      const { doubt = 0 } = match;
      const isBetter =
        !best || match.cost < best.cost || (match.cost === best.cost && doubt < (best.doubt ?? 0));
      // Text that looks like a text component is one, e.g. on a page of an unknown book.
      const isClearer =
        match.cost === best?.cost && doubt === (best.doubt ?? 0) && best.isPlain && !match.isPlain;
      if (isBetter || isClearer) best = match;
      if (best!.cost === 0 && !best!.isPlain && !best!.doubt) break;
    }
    return best!;
  }

  /**
   * Describes an object that leaves open what it belongs to, such as an entity without `id`. Only
   * the objects that have all of its properties are possible.
   */
  private matchPartial(
    value: DataObject,
    type: SchemaType,
    scope: Scope,
    depth: number,
  ): Match | undefined {
    const structs = this.structsAt([{ type, scope }], value);
    if (structs.length < 2) return undefined;
    // Items and entities can also have properties that the author of the datapack invented.
    const all = Object.keys(value).filter((key) => value[key] !== undefined);
    const keys = all.filter((key) => structs.some(({ fields }) => fields.has(key)));
    const withKeys = structs.filter(({ fields }) => keys.every((key) => fields.has(key)));
    if (keys.length === 0 || withKeys.length === 0) return undefined;
    // `Color:8b` belongs to a sheep and not to an arrow, whose color is an integer.
    const exact = withKeys.filter(({ fields }) =>
      keys.every((key) => this.hasSize(fields.get(key)!, value[key]!)),
    );
    const possible = exact.length > 0 ? exact : withKeys;
    const children = keys.map((key): [string, Match] => {
      const fields = possible.map((struct) => struct.fields.get(key)!);
      const type = unionOf(fields.map((field) => field.type));
      const inner = { ...fields[0]!.scope, key };
      return [key, this.match(value[key]!, type, inner, depth + 1)];
    });
    for (const key of all) {
      if (!keys.includes(key)) children.push([key, accept(value[key]!, [], true)]);
    }
    const match = this.combine(value, [], children);
    match.typed.alternatives = possible.map(({ names }) => names);
    return match;
  }

  /** Whether a number with a suffix has the type that a place asks for. */
  private hasSize({ type, scope }: DataPlace, value: DataValue): boolean {
    const suffix = value instanceof Literal && /^[-+.\d]+([bslfd])$/i.exec(value.text)?.[1];
    if (!suffix) return true;
    const size = SIZE_OF_SUFFIX[suffix.toLowerCase()];
    return this.resolve(type, scope).some(
      ({ type }) =>
        (type.kind !== 'number' && type.kind !== 'enum') ||
        type.size === undefined ||
        type.size === size,
    );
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
      ...(type.registry !== undefined && {
        registry: type.registry,
        tags: type.tags,
        excluded: type.excluded,
      }),
      ...(type.holds && {
        holds: {
          format: type.holds.format,
          ...(type.holds.type && {
            place: { type: type.holds.type, scope: { ...scope, isPartial: true } },
          }),
        },
      }),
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
          this.select(this.data.tables[type.table] ?? {}, index, scope).flatMap(([key, entry]) =>
            this.resolve(
              entry,
              scope,
              [...names, `${type.table.replace(/^\w+:/, '')}/${key}`],
              attributes,
            ),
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
              const selected = this.select(named, index, scope).map(([, entry]) => entry);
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
  ): [key: string, type: SchemaType][] {
    const name = typeof index === 'string' ? index : readAccessor(index, scope);
    if (isPath(index)) this.reads?.push({ index, distance: scope.objects.length, name });
    // Text components select an entity, as in `{"nbt": "Pos", "entity": "@e[type=pig]"}`.
    const isSelector = name?.startsWith('@') ?? false;
    const key = isSelector ? /[[,]\s*type\s*=\s*([a-z0-9_:]+)/.exec(name!)?.[1] : name;
    if (key === undefined && isSelector) return Object.entries(table);
    // A tag such as `#minecraft:raiders` can be any entry as well.
    const isAny = key === '%fallback' || key?.startsWith('#');
    if (isAny || (key === undefined && scope.isPartial)) return Object.entries(table);
    const found = [key && withoutNamespace(key), key === undefined && '%none', '%unknown'].find(
      (candidate) => candidate && table[candidate],
    );
    return found ? [[found, table[found]!]] : [];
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
        if (typeof value === 'string') {
          const isBroken =
            inherited.holds?.format === 'snbt' && !value.includes('$(') && !isSnbt(value);
          if (isBroken) {
            return {
              ...acceptAs(),
              problems: [{ path: [], message: 'must be valid SNBT' }],
              cost: WRONG_LITERAL,
            };
          }
          return { ...acceptAs(), isPlain: !inherited.holds && looksLikeContent(value) };
        }
        return this.isLenient && isScalar(value)
          ? tolerate(acceptAs(), 'string')
          : reject('must be text', WRONG_KIND);
      case 'boolean':
        if (typeof value === 'boolean' || isNumeric(value)) return acceptAs();
        return this.isLenient && /^(?:true|false)$/i.test(String(value))
          ? tolerate(acceptAs(), 'boolean')
          : reject('must be true or false', WRONG_KIND);
      case 'number':
        if (!isNumeric(value) && typeof value !== 'boolean') {
          return reject('must be a number', WRONG_KIND);
        }
        return isInRange(value, type)
          ? acceptAs()
          : reject(`must be ${describeRange(type)}`, WRONG_LITERAL);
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
    const inner: Scope = { ...scope, objects: [...scope.objects, value], key: undefined };
    const allNames = new Set(names);
    const properties = this.collectFields(fields, inner, allNames);
    const children: [string, Match][] = [];
    const keyRegistries = new Map<string, string>();
    const missing: string[] = [];
    for (const [key, { type, optional, scope: fieldScope }] of properties.named) {
      const child = value[key];
      if (child !== undefined) {
        children.push([key, this.match(child, type, { ...fieldScope, key }, depth + 1)]);
      } else if (!optional) missing.push(key);
    }
    for (const [key, child] of Object.entries(value)) {
      if (child === undefined || properties.named.has(key)) continue;
      let registry: string | undefined;
      const dynamic = properties.dynamic.find((field) => {
        const match = this.match(key, field.key, { ...field.scope, key }, depth + 1);
        ({ registry } = match.typed);
        return match.cost === 0 && this.acceptsKey(key, field.key);
      });
      if (dynamic && registry) keyRegistries.set(key, registry);
      const foreign = registry ? undefined : this.matchForeign(key, child, allNames);
      if (foreign) {
        children.push([key, foreign]);
        continue;
      }
      children.push([
        key,
        dynamic
          ? this.match(child, dynamic.type, { ...dynamic.scope, key }, depth + 1)
          : ignored(child),
      ]);
    }
    const match = this.combine(value, [...allNames], children);
    if (keyRegistries.size > 0) match.typed.keyRegistries = keyRegistries;
    return missing.reduce((result, key) => withProblem(result, `\`${key}\` is missing`), match);
  }

  /**
   * Items can have the properties of other items. Some of them even work: a thrown cauldron with
   * `CustomPotionEffects` acts like a potion.
   */
  private matchForeign(key: string, value: DataValue, names: Set<string>): Match | undefined {
    if (![...names].some((name) => name.startsWith('item/'))) return undefined;
    const place = this.placeOf('minecraft:item');
    const owners = this.structsAt([place]).filter(({ fields }) => fields.has(key));
    if (owners.length === 0) return undefined;
    for (const owner of owners) for (const name of owner.names) names.add(name);
    const type = unionOf(owners.map(({ fields }) => fields.get(key)!.type));
    // The game does not complain about properties that it does not expect.
    return { ...this.match(value, type, place.scope, 0), problems: [], cost: 0 };
  }

  /** Keys that start with `!` remove a component and belong to a field of their own. */
  private acceptsKey(key: string, type: SchemaType): boolean {
    const isRemoval = key.startsWith('!');
    return type.kind !== 'string' || type.registry !== 'data_component_type' || isRemoval;
  }

  /** Later fields replace earlier ones with the same name, as in the schema language. */
  private collectFields(
    fields: readonly SchemaField[],
    scope: Scope,
    names: Set<string>,
    choice?: { field: SchemaField; variant: Resolved },
  ) {
    const named = new Map<string, { type: SchemaType; optional: boolean; scope: Scope }>();
    const dynamic: { key: SchemaType; type: SchemaType; scope: Scope }[] = [];
    const add = (current: readonly SchemaField[], currentScope: Scope) => {
      for (const field of current) {
        if (!this.isActive(field)) continue;
        if ('spread' in field) {
          const included =
            field === choice?.field ? [choice.variant] : this.resolve(field.spread, currentScope);
          for (const resolved of included) {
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
      isPlain: children.some(([, match]) => match.isPlain),
      doubt: children.reduce((sum, [, match]) => sum + (match.doubt ?? 0), 0),
    };
  }
}

/** A name that was read from the data around a value, to select an entry of a table. */
interface Read {
  index: Exclude<SchemaIndex, string>;
  /** How many of the innermost objects were not visible. */
  distance: number;
  name: string | undefined;
}

/** Properties whose types were found out earlier, now for other surrounding data. */
class Fields {
  private readonly fields: ReadonlyMap<string, DataPlace>;
  private readonly objects: readonly DataObject[];

  constructor(fields: ReadonlyMap<string, DataPlace>, objects: readonly DataObject[]) {
    this.fields = fields;
    this.objects = objects;
  }

  has(key: string): boolean {
    return this.fields.has(key);
  }

  get(key: string): DataPlace | undefined {
    const place = this.fields.get(key);
    return place && { type: place.type, scope: { ...place.scope, objects: this.objects } };
  }

  keys(): Iterable<string> {
    return this.fields.keys();
  }
}

interface KnownStruct extends Omit<FoundStruct, 'fields'> {
  fields: Fields;
}

interface FoundStruct {
  names: readonly string[];
  fields: ReadonlyMap<string, DataPlace>;
  /** Properties with variable names, such as item components. */
  entries: readonly (DataPlace & { key: SchemaType })[];
  /** Whether it can also have properties with any other name. */
  acceptsAnyKey: boolean;
}

const ids = new WeakMap<SchemaType, number>();
const idsByContent = new Map<string, number>();

/** Equal types have the same number, which is faster to compare than their content. */
function idOf(type: SchemaType): number {
  let id = ids.get(type);
  if (id === undefined) {
    const content = JSON.stringify(type);
    id = idsByContent.get(content) ?? idsByContent.size;
    idsByContent.set(content, id);
    ids.set(type, id);
  }
  return id;
}

function distinct(types: readonly SchemaType[]): SchemaType[] {
  return [...new Map(types.map((type) => [idOf(type), type])).values()];
}

function distinctPlaces(places: readonly DataPlace[]): DataPlace[] {
  return [...new Map(places.map((place) => [idOf(place.type), place])).values()];
}

/** One type for values that can have any of the types. */
function unionOf(types: readonly SchemaType[]): SchemaType {
  const members = distinct(types);
  return members.length === 1 ? members[0]! : { kind: 'union', members };
}

function isPath(index: SchemaIndex): index is Exclude<SchemaIndex, string> {
  return typeof index !== 'string';
}

function accept(value: DataValue, types: readonly string[], isOpaque: boolean): Match {
  return { typed: { value, types, isOpaque, children: new Map() }, problems: [], cost: 0 };
}

function ignored(value: DataValue): Match {
  const match = accept(value, [], true);
  return { ...match, typed: { ...match.typed, isIgnored: true }, doubt: IGNORED };
}

const looksLikeContent = (value: DataValue) =>
  typeof value === 'string' && /^\s*[{[]\s*["{[]/.test(value);

const SIZE_OF_SUFFIX: Record<string, NumberSize> = {
  b: 'byte',
  s: 'short',
  l: 'long',
  f: 'float',
  d: 'double',
};

function tolerate(match: Match, expected: TypedValue['expected']): Match {
  return { ...match, typed: { ...match.typed, expected }, doubt: TOLERATED };
}

function withProblem(match: Match, message: string): Match {
  return {
    ...match,
    problems: [...match.problems, { path: [], message }],
    cost: limitCost(match.cost + WRONG_LITERAL),
  };
}

/** Identifies the types that the parameters of a type stand for. */
function describeParameters({ parameters }: Scope): string {
  if (parameters.size === 0) return '';
  return [...parameters]
    .map(([path, { type, scope }]) => `${path}=${idOf(type)}(${describeParameters(scope)})`)
    .join();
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

interface Range {
  min?: number;
  max?: number;
}

function isScalar(value: DataValue): boolean {
  return typeof value === 'boolean' || isNumeric(value);
}

function isNumeric(value: DataValue): boolean {
  return typeof value === 'number' || (value instanceof Literal && !value.text.startsWith('['));
}

function isInRange(value: DataValue, { min = -Infinity, max = Infinity }: Range): boolean {
  const number = value instanceof Literal ? Number.parseFloat(value.text) : Number(value);
  return Number.isNaN(number) || (number >= min && number <= max);
}

function describeRange({ min, max }: Range): string {
  if (min === undefined) return `at most ${max}`;
  return max === undefined ? `at least ${min}` : `between ${min} and ${max}`;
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
