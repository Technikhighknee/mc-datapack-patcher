import {
  asIntegerList,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
} from '../../formats/data.ts';
import { stringifySnbt } from '../../formats/snbt.ts';
import type { DataPlace, DataSchema } from '../../minecraft/schema/data-schema.ts';
import { parseEmbeddedData } from '../command-argument.ts';
import { withoutDefaultNamespace } from '../identifiers.ts';
import type { Reporter } from '../patch-context.ts';
import type { PathStep } from './data-path.ts';
import type { Usage } from './typed-editor.ts';

/**
 * Patches describe how an object changes, but commands also address single properties of it, as in
 * `SelectedItem.tag.display.Name`. Instead of describing every path as well, an example with a
 * placeholder at this path is converted: where the placeholder ends up is the new path.
 *
 * Conversions keep placeholders because macros contain them, too.
 */
const PLACEHOLDER = '$(example)';
const UNKNOWN_PROPERTY = 'example_property';

/** Enough properties to notice that an object was split into several ones. */
const MAX_PROPERTIES = 12;
const MAX_DEPTH = 3;

/** One step to a value: a property, or an entry of a list. */
type Step = { key: string } | { index: number; isArray?: boolean };

interface Found {
  steps: Step[];
  /** What surrounds the value at each step, e.g. other properties that a filter requires. */
  siblings: DataObject[];
}

export interface Located {
  /** The new path, without the steps before the example. */
  text: string;
  steps: readonly Step[];
}

export type Outcome<Value> = { value: Value; warnings: string[] } | { problem: string | undefined };

type Edit = (value: DataValue, place: DataPlace, usage: Usage) => DataValue;

export class Examples {
  private readonly schema: DataSchema;
  private readonly edit: Edit;

  constructor(schema: DataSchema, edit: Edit) {
    this.schema = schema;
    this.edit = edit;
  }

  /** Whether no change concerns the data at a path, so it can stay as it is. */
  isUnchanged(steps: readonly PathStep[], start: DataPlace, usage: Usage): boolean {
    const last = steps.at(-1);
    // A filter at the end describes an object, so nothing else can be in its place.
    const leaf = last && readFilter(last) ? {} : new Literal(PLACEHOLDER);
    const before = stringifySnbt(buildExample(steps, leaf));
    return [true, false].every((isPattern) => {
      const attempt = this.convert(steps, leaf, start, { ...usage, isPattern });
      return attempt.problem === undefined && stringifySnbt(attempt.value) === before;
    });
  }

  /** Finds the new path to the value that `steps` led to, starting at `start`. */
  locate(steps: readonly PathStep[], start: DataPlace, usage: Usage): Outcome<Located> {
    return this.locateAny(steps, start, this.follow(steps, start), usage, 0);
  }

  /**
   * Finds a path that exists in the same data as one that ends with a filter. The filter can move:
   * `Enchantments[{id:"a",lvl:1}]` becomes `levels{a:1}`.
   */
  locateTest(steps: readonly PathStep[], start: DataPlace, usage: Usage): string | undefined {
    const last = steps.at(-1);
    const filter = last && readFilter(last);
    if (!filter) return undefined;
    const entry = last.kind === 'index' ? [filter] : filter;
    const isPlain = steps.slice(0, -1).every(({ kind }) => kind === 'key');
    const result = this.convert(steps.slice(0, -1), entry, start, { ...usage, isPattern: true });
    if (!isPlain || result.problem !== undefined) return undefined;
    const { text, value } = followOnly(result.value, (child) => isObject(child));
    return text === '' || !isObject(value) || Object.keys(value).length === 0
      ? undefined
      : text + stringifySnbt(value);
  }

  /** Converts a value that is written to the old path, and reads it at the new one. */
  convertValue(
    steps: readonly PathStep[],
    value: DataValue,
    start: DataPlace,
    target: readonly Step[],
    usage: Usage,
  ): Outcome<DataValue> {
    let problem: string | undefined;
    // Incomplete data is ignored in items, but it is fine in something that is only compared.
    for (const isPattern of [false, true]) {
      const attempt = this.convert(steps, value, start, { ...usage, isPattern });
      const converted = readAt(attempt.value, target);
      if (attempt.problem === undefined && converted !== undefined) {
        return { value: converted, warnings: attempt.warnings };
      }
      problem ??= attempt.problem;
      // The value has a place of its own, so it is not incomplete.
      if (!isPattern && this.relocate(steps, value, start, usage)) break;
    }
    return { problem };
  }

  /**
   * Converts a value that does not belong to the new path of its property, because only other
   * values do. Returns where it belongs instead.
   */
  relocate(
    steps: readonly PathStep[],
    value: DataValue,
    start: DataPlace,
    usage: Usage,
  ): { text: string; value: DataValue } | undefined {
    if (steps.some(({ kind }) => kind !== 'key')) return undefined;
    const attempt = this.convert(steps, value, start, { ...usage, isPattern: false });
    const found = followOnly(attempt.value, () => true);
    const isFound = found.text !== '' && !isObject(found.value) && attempt.problem === undefined;
    return isFound ? found : undefined;
  }

  private follow(steps: readonly PathStep[], start: DataPlace): readonly DataPlace[] {
    return steps.reduce<readonly DataPlace[]>(
      (places, step) => {
        if (step.kind === 'filter') return places;
        return this.schema.follow(places, step.kind === 'key' ? step.key : 0).places;
      },
      [start],
    );
  }

  /** Lists and objects are located by their content, because conversions look at it. */
  private locateAny(
    steps: readonly PathStep[],
    start: DataPlace,
    target: readonly DataPlace[],
    usage: Usage,
    depth: number,
  ): Outcome<Located> {
    const last = steps.at(-1);
    const filter = last && last.kind !== 'key' ? readFilter(last) : undefined;
    const known = depth < MAX_DEPTH ? this.schema.shapeOf(target) : undefined;
    // A filter only fits an object, even if its content is up to the author.
    const shape = known ?? (filter && { isList: false as const, properties: [] });
    if (!shape) return this.locateValue(steps, start, usage);
    const inner: PathStep[] = shape.isList
      ? [{ kind: 'index', text: '0' }]
      : (shape.properties.length > 0 ? shape.properties : [UNKNOWN_PROPERTY])
          .filter((key) => filter?.[key] === undefined)
          .slice(0, MAX_PROPERTIES)
          .map((key) => ({ kind: 'key', key, text: key }));
    const problems = new Set<string | undefined>();
    const warnings = new Set<string>();
    const parents = new Map<string, Located>();
    const absorbed = new Map<string, Located>();
    for (const step of inner) {
      const next = this.schema.follow(target, step.kind === 'key' ? step.key : 0).places;
      const result = this.locateAny([...steps, step], start, next, usage, depth + 1);
      if ('problem' in result) {
        // What is wrong with one of many properties says nothing about the object.
        if (filter || shape.isList) problems.add(result.problem);
        continue;
      }
      for (const warning of result.warnings) warnings.add(warning);
      // A list entry such as `[{id:"a"}]` can become the property `a` of an object.
      const isAbsorbed =
        filter && last?.kind === 'index' && countLists(result.value.steps) < countIndexes(steps);
      if (isAbsorbed) absorbed.set(result.value.text, result.value);
      const parent = withoutLast(result.value);
      if (parent) parents.set(parent.text, parent);
      else if (!isAbsorbed) return { problem: undefined };
    }
    const [property] = absorbed.values();
    if (property && absorbed.size === 1) return { value: property, warnings: [...warnings] };
    const [parent, ...others] = parents.values();
    if (parent && others.length === 0) return { value: parent, warnings: [...warnings] };
    return { problem: problems.size === 1 ? [...problems][0] : undefined };
  }

  private locateValue(
    steps: readonly PathStep[],
    start: DataPlace,
    usage: Usage,
  ): Outcome<Located> {
    let problem: string | undefined;
    for (const isPattern of [true, false]) {
      const attempt = this.convert(steps, new Literal(PLACEHOLDER), start, { ...usage, isPattern });
      problem ??= attempt.problem;
      if (attempt.problem !== undefined) continue;
      const [found, ...others] = findPlaceholder(attempt.value);
      if (!found || others.length > 0) continue;
      const text = render(found, steps, isPattern);
      if (text !== undefined) {
        return { value: { text, steps: found.steps }, warnings: attempt.warnings };
      }
    }
    return { problem };
  }

  private convert(
    steps: readonly PathStep[],
    leaf: DataValue,
    start: DataPlace,
    usage: Usage,
  ): { value: DataValue; problem?: string; warnings: string[] } {
    let problem: string | undefined;
    const warnings: string[] = [];
    const report: Reporter = {
      info: () => {},
      repaired: () => {},
      warning: (message) => warnings.push(message),
      unsupported: (message) => {
        problem ??= message;
      },
      error: (message) => {
        problem ??= message;
      },
    };
    const value = this.edit(buildExample(steps, leaf), start, {
      ...usage,
      isExample: true,
      createTag: () => '',
      createFunction: () => '',
      createPredicate: () => '',
      runFirst: undefined,
      report,
      onDoubt: (message) => warnings.push(message),
    });
    return { value, warnings, ...(problem !== undefined && { problem }) };
  }
}

/** Follows objects as long as they have a single property. */
function followOnly(
  start: DataValue,
  accepts: (child: DataValue) => boolean,
): { text: string; value: DataValue } {
  let text = '';
  let value = start;
  while (isObject(value)) {
    const entries = Object.entries(value);
    const [key, child] = entries[0] ?? [];
    if (entries.length !== 1 || !key || child === undefined || !accepts(child)) break;
    text += `${text === '' ? '' : '.'}${renderProperty(key)}`;
    value = child;
  }
  return { text, value };
}

/** Writes the smallest data that has a value at the path. */
function buildExample(steps: readonly PathStep[], leaf: DataValue): DataValue {
  return steps.reduceRight<DataValue>((inner, step) => {
    if (step.kind === 'key') return { [step.key]: inner };
    const filter = readFilter(step);
    const value = filter && isObject(inner) ? merge(filter, inner) : inner;
    if (step.kind !== 'index') return value;
    return [...Array.from({ length: step.position ?? 0 }, () => ({})), value];
  }, leaf);
}

export function readFilter(step: PathStep): DataObject | undefined {
  if (step.kind === 'key' || step.filter === undefined) return undefined;
  const filter = parseEmbeddedData(step.filter)?.value;
  return isObject(filter) ? filter : undefined;
}

function merge(left: DataObject, right: DataObject): DataObject {
  const merged = { ...left };
  for (const [key, value] of Object.entries(right)) {
    const other = merged[key];
    merged[key] = isObject(other) && isObject(value) ? merge(other, value) : value;
  }
  return merged;
}

function findPlaceholder(value: DataValue): Found[] {
  if (value instanceof Literal) {
    if (value.text === PLACEHOLDER) return [{ steps: [], siblings: [] }];
    const [, content] = /^\[[BIL];(.*)\]$/.exec(value.text) ?? [];
    const index = content?.split(',').indexOf(PLACEHOLDER) ?? -1;
    return index < 0 ? [] : [{ steps: [{ index, isArray: true }], siblings: [{}] }];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => prepend({ index }, {}, findPlaceholder(item)));
  }
  if (!isObject(value)) return [];
  return Object.entries(value).flatMap(([key, child]) => {
    if (child === undefined) return [];
    const { [key]: _child, ...siblings } = value;
    return prepend({ key }, siblings, findPlaceholder(child));
  });
}

function prepend(step: Step, siblings: DataObject, found: Found[]): Found[] {
  return found.map((inner) => ({
    steps: [step, ...inner.steps],
    siblings: [siblings, ...inner.siblings],
  }));
}

/** Writes the new path with the indexes and filters of the old one. */
function render(
  { steps, siblings }: Found,
  before: readonly PathStep[],
  isPattern: boolean,
): string | undefined {
  const indexes = before.filter((step) => step.kind === 'index');
  const hasFilter = before.some((step) => step.kind !== 'key' && step.filter !== undefined);
  // Without a comparison, the conversion may add properties that the filter did not ask for.
  if (hasFilter && !isPattern) return undefined;
  let text = '';
  for (const [position, step] of steps.entries()) {
    const required = hasFilter ? siblings[position]! : {};
    if ('key' in step) {
      const previous = steps[position - 1];
      const isInList = previous && 'index' in previous;
      // The path begins with a property, so nothing was required there.
      if (position > 0 && !isInList && Object.keys(required).length > 0)
        text += stringifySnbt(required);
      text += `${text === '' ? '' : '.'}${renderProperty(step.key)}`;
      continue;
    }
    if (step.isArray) {
      text += `[${step.index}]`;
      continue;
    }
    // Entries that became properties have no index anymore.
    while (indexes.length > countLists(steps.slice(position)) && canDisappear(indexes[0]!)) {
      indexes.shift();
    }
    const index = indexes.shift();
    if (!index) return undefined;
    const filter = siblings[position + 1] ?? {};
    const hasConditions = siblings
      .slice(position + 1)
      .some((required) => Object.keys(required).length > 0);
    // Without its conditions, the path would lead to more than before.
    if (index.filter && !/^\{\s*\}$/.test(index.filter) && !hasConditions) {
      return undefined;
    }
    text += `[${index.filter !== undefined && Object.keys(filter).length > 0 ? stringifySnbt(filter) : index.filter === undefined ? index.text : ''}]`;
  }
  return indexes.every(canDisappear) ? text : undefined;
}

/** Whether an entry can have become a property, because more than its index is known. */
function canDisappear(index: PathStep): boolean {
  return index.kind === 'index' && (index.filter !== undefined || index.position !== undefined);
}

function renderProperty(key: string): string {
  return /^[^\s.[\]{}"':]+$/.test(key) ? key : JSON.stringify(key);
}

function withoutLast({ text, steps }: Located): Located | undefined {
  const last = steps.at(-1);
  // Properties of an object that moved on their own do not tell where the object is.
  if (!last || steps.length < 2) return undefined;
  const suffix = 'key' in last ? `.${renderProperty(last.key)}` : /\[[^[]*\]$/.exec(text)?.[0];
  if (!suffix || !text.endsWith(suffix)) return undefined;
  return { text: text.slice(0, -suffix.length), steps: steps.slice(0, -1) };
}

const countLists = (steps: readonly Step[]) =>
  steps.filter((step) => 'index' in step && !step.isArray).length;
const countIndexes = (steps: readonly PathStep[]) =>
  steps.filter(({ kind }) => kind === 'index').length;

/** Identifiers can be written with and without the default namespace. */
function readAt(value: DataValue, steps: readonly Step[]): DataValue | undefined {
  return steps.reduce<DataValue | undefined>((current, step) => {
    if ('key' in step) {
      if (!isObject(current)) return undefined;
      const key = Object.keys(current).find(
        (name) => withoutDefaultNamespace(name) === withoutDefaultNamespace(step.key),
      );
      return key === undefined ? undefined : current[key];
    }
    if (Array.isArray(current)) return current[step.index];
    return current instanceof Literal ? asIntegerList(current)?.[step.index] : undefined;
  }, value);
}
