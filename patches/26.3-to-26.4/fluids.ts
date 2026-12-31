import {
  createIdMapper,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Operation,
  type Reporter,
  replaceProperties,
  updateCommandData,
  updateObjects,
  withNamespace,
} from '#patch-api';

const FLUID_OF_FLOWING_FLUID = createIdMapper({
  flowing_water: 'water',
  flowing_lava: 'lava',
});

const HAS_FLOWING_VARIANT = new Set(['minecraft:water', 'minecraft:lava']);

/** Commands that accept inline predicates, item modifiers, loot tables or features. */
const COMMANDS_WITH_PREDICATES = ['execute', 'item', 'loot', 'place'];

interface FluidGroup {
  fluids: string[];
  /** Whether only source blocks or only flowing blocks match. Undefined if both match. */
  source?: 'true' | 'false';
}

/** Flowing water and lava are no longer separate fluids, but have the property `source`. */
export const convertFluids: Operation[] = [
  updateObjects({
    title: 'Replace the fluids `flowing_water` and `flowing_lava` in block predicates',
    in: undefined,
    update: convertBlockPredicate,
  }),
  updateCommandData({
    title: 'Replace these fluids in block predicates in commands',
    commands: COMMANDS_WITH_PREDICATES,
    update: convertBlockPredicate,
  }),
  updateObjects({
    title: 'Replace these fluids in location predicates',
    in: undefined,
    update: (location, { report }) => convertLocationPredicate(location, report),
  }),
  updateCommandData({
    title: 'Replace these fluids in location predicates in commands',
    commands: COMMANDS_WITH_PREDICATES,
    update: (location, { report }) => convertLocationPredicate(location, report),
  }),
  updateObjects({
    title: 'Convert the fluid states of springs',
    in: 'worldgen',
    update: convertSpring,
  }),
  updateCommandData({
    title: 'Convert the fluid states of springs in commands',
    commands: ['place'],
    update: convertSpring,
  }),
  customOperation('Replace these fluids in fluid tags', (context) => {
    for (const { id, path } of context.resources('tags/fluid')) {
      const tag = context.readJson(path);
      if (!isObject(tag) || !Array.isArray(tag.values)) continue;
      const isVanilla = id.startsWith('minecraft:');
      tag.values = convertTagValues(tag.values, isVanilla, context.reportAt(path));
      context.writeJson(path, tag);
    }
  }),
];

function convertBlockPredicate(predicate: DataObject): void {
  if (!isSameId(predicate.type, 'matching_fluids')) return;
  const { fluids, ...rest } = predicate;
  const alternatives = groupFluids(fluids).map(
    (group): DataObject => ({
      ...rest,
      fluids: singleOrList(group.fluids),
      ...(group.source && { state: { source: group.source } }),
    }),
  );
  if (alternatives.length === 0) return;
  const replacement =
    alternatives.length === 1
      ? alternatives[0]!
      : { type: 'minecraft:any_of', predicates: alternatives };
  replaceProperties(predicate, Object.entries(replacement));
}

function convertLocationPredicate(location: DataObject, report: Reporter): void {
  const { fluid } = location;
  if (!isObject(fluid)) return;
  const groups = groupFluids(fluid.fluids);
  if (groups.length > 1) {
    report.unsupported(
      'This location predicate mixes source blocks and flowing fluids in a way that a single predicate can no longer express. Split it into several predicates.',
    );
    return;
  }
  const source = groups[0]?.source;
  const state = convertStateCondition(fluid.state, source);
  if (state === undefined) {
    report.unsupported(
      'The fluid property `falling` was removed. Use the properties `source` and `level` instead (falling fluids have the level 8).',
    );
    return;
  }
  if (groups[0]) fluid.fluids = singleOrList(groups[0].fluids);
  if (Object.keys(state).length > 0) fluid.state = state;
}

/** Returns undefined if the condition cannot be expressed. */
function convertStateCondition(
  condition: DataValue | undefined,
  source: FluidGroup['source'],
): DataObject | undefined {
  const { falling, level, ...rest }: DataObject = isObject(condition) ? condition : {};
  if (falling === undefined && level === undefined) return source ? { ...rest, source } : rest;
  const isFalling = falling === undefined ? undefined : String(falling);
  if (isFalling === 'true' || level !== undefined) {
    // Source blocks had no level and never fall.
    if (source === 'true') return undefined;
    return { ...rest, level: isFalling === 'true' ? '8' : level, source: 'false' };
  }
  if (source === 'true') return { ...rest, source };
  return source === 'false' ? { ...rest, level: { max: '7' }, source } : undefined;
}

function convertSpring(feature: DataObject): void {
  if (!isSameId(feature.type, 'spring_feature')) return;
  const { state } = feature;
  if (!isObject(state) || typeof state.id !== 'string') return;
  const { id } = state;
  const { falling, level, ...rest }: DataObject = isObject(state.properties)
    ? state.properties
    : {};
  const fluid = FLUID_OF_FLOWING_FLUID(id);
  if (fluid) {
    // These are the values that apply if a property is missing.
    const newLevel = String(falling ?? 'true') === 'true' ? '8' : String(level ?? '1');
    feature.state = { id: fluid, properties: { ...rest, level: newLevel, source: 'false' } };
  } else if (falling !== undefined) {
    feature.state = Object.keys(rest).length > 0 ? { id, properties: rest } : { id };
  }
}

function convertTagValues(values: DataValue[], isVanilla: boolean, report: Reporter): DataValue[] {
  const idOf = (entry: DataValue) => {
    const id = isObject(entry) ? entry.id : entry;
    return typeof id === 'string' ? withNamespace(id) : undefined;
  };
  const ids = new Set(values.map(idOf));
  const converted = values.flatMap((entry): DataValue[] => {
    const id = idOf(entry);
    const fluid = id && FLUID_OF_FLOWING_FLUID(id);
    if (!fluid) return [entry];
    if (ids.has(withNamespace(fluid))) return [];
    return [isObject(entry) ? { ...entry, id: fluid } : fluid];
  });
  const changesMeaning = [...HAS_FLOWING_VARIANT].some((fluid) => {
    const hasSource = ids.has(fluid);
    const hasFlowing = ids.has(fluid.replace(':', ':flowing_'));
    // The game itself checks for source blocks where its own tags only contain `minecraft:water`.
    return hasSource !== hasFlowing && !(isVanilla && hasSource);
  });
  if (changesMeaning) {
    report.warning(
      'Fluid tags can no longer distinguish source blocks and flowing fluids, so this tag matches both now. If that matters, check the property `source` where you use the tag.',
    );
  }
  return converted;
}

/** Separates fluids by whether source blocks, flowing blocks or both were listed. */
function groupFluids(fluids: DataValue | undefined): FluidGroup[] {
  const ids = (Array.isArray(fluids) ? fluids : [fluids]).filter((id) => typeof id === 'string');
  const listed = new Set(ids.map(withNamespace));
  const groups = new Map<FluidGroup['source'], Set<string>>();
  for (const id of ids) {
    const fluid = FLUID_OF_FLOWING_FLUID(id);
    const source = sourceCondition(withNamespace(id), fluid, listed);
    const group = groups.get(source) ?? new Set();
    groups.set(source, group.add(fluid ?? id));
  }
  return [...groups].map(([source, group]) => ({ fluids: [...new Set(group)], source }));
}

function sourceCondition(
  id: string,
  fluidOfFlowing: string | undefined,
  listed: Set<string>,
): FluidGroup['source'] {
  if (fluidOfFlowing) return listed.has(withNamespace(fluidOfFlowing)) ? undefined : 'false';
  if (!HAS_FLOWING_VARIANT.has(id)) return undefined;
  return listed.has(id.replace(':', ':flowing_')) ? undefined : 'true';
}

function singleOrList(values: string[]): DataValue {
  return values.length === 1 ? values[0]! : values;
}
