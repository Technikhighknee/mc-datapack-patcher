import {
  type Change,
  createIdMapper,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
  replaceProperties,
  type,
  type Usage,
  withNamespace,
} from '#patch-api';

const FLUID_OF_FLOWING_FLUID = createIdMapper({
  flowing_water: 'water',
  flowing_lava: 'lava',
});

const HAS_FLOWING_VARIANT = new Set(['minecraft:water', 'minecraft:lava']);

/** The level of falling fluids. Other flowing fluids have a lower one. */
const FALLING = '8';
const MAX_LEVEL_WITHOUT_FALLING = '7';

interface FluidGroup {
  /** Undefined if any fluid matches. */
  fluids?: string[];
  /** Whether only source blocks or only flowing blocks match. Undefined if both match. */
  source?: 'true' | 'false';
}

/** Flowing water and lava are no longer separate fluids, but have the property `source`. */
export const fluidChanges: Change[] = [
  {
    title: 'The state `source` replaces the fluids `flowing_water` and `flowing_lava` in blocks',
    at: type('MatchingFluidsPredicate'),
    update: convertBlockPredicate,
  },
  {
    title: 'The state `source` replaces these fluids in locations',
    at: type('FluidPredicate'),
    update: convertFluidPredicate,
  },
  {
    title: 'Locations that need several fluid predicates become several conditions',
    at: type('LocationCheck'),
    update: splitLocationCheck,
  },
  {
    title: 'The state `source` replaces these fluids in springs',
    at: type('SpringConfig'),
    update: (spring) => {
      if (spring.state !== undefined) spring.state = convertFluidState(spring.state);
    },
  },
];

export const convertFluidTags = customOperation(
  'Replace the fluids `flowing_water` and `flowing_lava` in fluid tags',
  (context) => {
    for (const { id, path } of context.resources('tags/fluid')) {
      const tag = context.readJson(path);
      if (!isObject(tag) || !Array.isArray(tag.values)) continue;
      const isVanilla = id.startsWith('minecraft:');
      tag.values = convertTagValues(tag.values, isVanilla, context.reportAt(path));
      context.writeJson(path, tag);
    }
  },
);

function convertBlockPredicate(predicate: DataObject): void {
  const { fluids, ...rest } = predicate;
  const alternatives = groupFluids(fluids).map(
    (group): DataObject => ({
      ...rest,
      fluids: singleOrList(group.fluids ?? []),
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

function convertFluidPredicate(predicate: DataObject, { parents, report }: Usage): void {
  const alternatives = findAlternatives(predicate);
  if (alternatives.length === 1) {
    replaceProperties(predicate, Object.entries(alternatives[0]!));
  } else if (alternatives.length === 0) {
    // The game ignores that the property no longer exists, so this still never matches.
    predicate.state = { falling: 'true' };
    report.warning(
      'This fluid predicate never matches, because source blocks neither fall nor have a level. Add flowing fluids if that is not intended.',
    );
  } else if (!parents.at(-2)?.types.includes('LocationCheck')) {
    report.unsupported(
      'This predicate mixes source blocks and flowing fluids in a way that a single predicate can no longer express. Split it into several predicates.',
    );
  }
}

function splitLocationCheck(condition: DataObject): void {
  const { predicate } = condition;
  if (!isObject(predicate) || !isObject(predicate.fluid)) return;
  const alternatives = findAlternatives(predicate.fluid);
  if (alternatives.length < 2) return;
  const terms = alternatives.map((fluid) => ({
    ...condition,
    predicate: { ...predicate, fluid },
  }));
  replaceProperties(condition, Object.entries({ type: 'minecraft:any_of', terms }));
}

/** Returns the fluid predicates that together match the same as before. */
function findAlternatives({ fluids, state }: DataObject): DataObject[] {
  const groups = fluids === undefined ? [{}] : groupFluids(fluids);
  return groups.flatMap((group) =>
    convertStateCondition(isObject(state) ? state : {}, group.source).map(
      (converted): DataObject => ({
        ...(group.fluids && { fluids: singleOrList(group.fluids) }),
        ...(Object.keys(converted).length > 0 && { state: converted }),
      }),
    ),
  );
}

function convertStateCondition(
  { falling, level, ...rest }: DataObject,
  source: FluidGroup['source'],
): DataObject[] {
  if (falling === undefined && level === undefined) return [source ? { ...rest, source } : rest];
  const isFalling = falling === undefined ? undefined : String(falling) === 'true';
  const conditions: DataObject[] = [];
  // Source blocks had no level and never fall.
  if (source !== 'false' && level === undefined && !isFalling) {
    conditions.push({ ...rest, source: 'true' });
  }
  if (source !== 'true') {
    conditions.push({ ...rest, level: convertLevel(level, isFalling), source: 'false' });
  }
  return conditions;
}

function convertLevel(level: DataValue | undefined, isFalling: boolean | undefined): DataValue {
  if (isFalling) return FALLING;
  if (level === undefined) return { max: MAX_LEVEL_WITHOUT_FALLING };
  const isOpen = isObject(level) && level.max === undefined;
  return isOpen && isFalling === false ? { ...level, max: MAX_LEVEL_WITHOUT_FALLING } : level;
}

function convertFluidState(state: DataValue): DataValue {
  if (!isObject(state) || typeof state.id !== 'string') return state;
  const { id } = state;
  const properties = isObject(state.properties) ? state.properties : {};
  const { falling, level, ...rest } = properties;
  const fluid = FLUID_OF_FLOWING_FLUID(id);
  if (fluid) {
    // These are the values that apply if a property is missing.
    const newLevel = String(falling ?? 'true') === 'true' ? FALLING : String(level ?? '1');
    return { id: fluid, properties: { ...rest, level: newLevel, source: 'false' } };
  }
  if (falling === undefined) return state;
  return Object.keys(rest).length > 0 ? { id, properties: rest } : { id };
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
