import {
  argument,
  asNumber,
  type Change,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  parseStructuredArgument,
  reference,
  renderStructuredArgument,
  splitCriteria,
  type,
  type Usage,
  withoutDefaultNamespace,
} from '#patch-api';

const MENTIONS = ['cauldron'];

/** What matches the same cauldrons as before, each with the properties it needs. */
type Cauldron = { block: string; properties?: DataObject };

export const blockChanges: Change[] = [
  {
    title: 'The block `dirt_path` replaces `grass_path`',
    at: [reference('block'), reference('item')],
    rename: { grass_path: 'dirt_path' },
  },
  {
    title: 'Cauldrons with water are the block `water_cauldron` in tags',
    at: reference('block'),
    becomes: {
      cauldron: {
        ids: ['minecraft:cauldron', 'minecraft:water_cauldron'],
        tag: 'minecraft:cauldrons',
      },
    },
  },
  {
    title: 'Cauldrons with water are the block `water_cauldron`',
    at: argument('block_state'),
    rewrite: (block) => convertCauldron(block, false),
    mentions: MENTIONS,
  },
  {
    title: 'Conditions for any cauldron check the tag `cauldrons`',
    at: argument('block_predicate'),
    rewrite: (block) => convertCauldron(block, true),
    mentions: MENTIONS,
  },
  {
    title: 'New structure blocks have the mode `load` instead of `save`',
    at: argument('block_state'),
    rewrite: keepSaveMode,
    mentions: ['structure_block'],
  },
  {
    title: 'Cauldrons with water are the block `water_cauldron` in data and world generation',
    at: type('BlockState'),
    update: convertBlockState,
    mentions: MENTIONS,
  },
  {
    title: 'Conditions for cauldrons check both blocks',
    at: type('LootCondition'),
    replace: convertCondition,
    mentions: MENTIONS,
  },
  {
    title: 'Triggers for cauldrons check both blocks',
    at: type('Advancement'),
    update: (advancement) => splitCriteria(advancement, convertCriterion),
    mentions: MENTIONS,
  },
  {
    title: 'Structure processors replace both blocks of cauldrons',
    at: type('ProcessorRule'),
    split: splitRule,
    mentions: MENTIONS,
  },
];

function convertCauldron(argument: string, isCondition: boolean): string {
  const block = parseStructuredArgument(argument);
  if (!isSameId(block.head, 'cauldron')) return argument;
  const namespace = block.head.startsWith('minecraft:') ? 'minecraft:' : '';
  const level = block.brackets?.find(({ key }) => key.trim() === 'level')?.value.trim();
  if (level === '0') block.brackets = undefined;
  else if (level !== undefined) block.head = `${namespace}water_cauldron`;
  else if (isCondition) block.head = '#minecraft:cauldrons';
  return renderStructuredArgument(block);
}

function keepSaveMode(argument: string): string {
  const block = parseStructuredArgument(argument);
  const states = block.brackets ?? [];
  if (!isSameId(block.head, 'structure_block')) return argument;
  if (states.some(({ key }) => key.trim() === 'mode')) return argument;
  const separator = states.length > 0 ? ',' : '';
  block.brackets = [...states, { separator, key: 'mode', operator: '=', value: 'save' }];
  return renderStructuredArgument(block);
}

/** Converts block states in data, e.g. `{Name:"minecraft:cauldron",Properties:{level:"3"}}`. */
function convertBlockState(state: DataObject, { isPattern, report }: Usage): void {
  const { Name, Properties } = state;
  if (!isSameId(Name, 'cauldron')) return;
  const level = isObject(Properties) ? String(Properties.level) : undefined;
  if (level === '0') delete state.Properties;
  else if (level && /^[1-3]$/.test(level)) state.Name = 'minecraft:water_cauldron';
  else if (isPattern) {
    report.unsupported(
      'Cauldrons with water are the block `water_cauldron` now, so this data only matches empty cauldrons. Check for both blocks.',
    );
  }
}

/** Finds the blocks that were a cauldron with a level, which can also be a range. */
export function cauldronsWith(properties: DataValue | undefined): Cauldron[] {
  const level = isObject(properties) ? properties.level : undefined;
  if (level === undefined) return [{ block: 'cauldron' }, { block: 'water_cauldron' }];
  const isRange = isObject(level);
  const minimum = asNumber(Number((isRange ? level.min : level) ?? 0)) ?? 0;
  const maximum = asNumber(Number((isRange ? level.max : level) ?? 3)) ?? 3;
  const cauldrons: Cauldron[] = [];
  if (minimum <= 0) cauldrons.push({ block: 'cauldron' });
  if (maximum >= 1) {
    const isLimited = !isRange || minimum > 1 || maximum < 3;
    const limits = isRange && minimum <= 1 ? { max: level.max } : level;
    cauldrons.push({
      block: 'water_cauldron',
      ...(isLimited && { properties: { level: limits } }),
    });
  }
  return cauldrons;
}

/** Writes an object again for each cauldron. */
function variantsOf(object: DataObject, key: 'properties' | 'state'): DataObject[] {
  return cauldronsWith(object[key]).map(({ block, properties }) => {
    const variant: DataObject = { ...object, block: `minecraft:${block}` };
    if (properties) variant[key] = properties;
    else delete variant[key];
    return variant;
  });
}

function convertCondition(condition: DataValue): DataValue {
  if (!isObject(condition) || !isSameId(condition.condition, 'block_state_property')) {
    return condition;
  }
  if (!isSameId(condition.block, 'cauldron')) return condition;
  const terms = variantsOf(condition, 'properties');
  return terms.length === 1 ? terms[0]! : { condition: 'minecraft:alternative', terms };
}

function convertCriterion(criterion: DataValue): DataValue[] {
  if (!isObject(criterion) || !isObject(criterion.conditions)) return [criterion];
  const { conditions, trigger } = criterion;
  if (!isSameId(conditions.block, 'cauldron')) return [criterion];
  // A cauldron that someone places is still empty.
  const isPlaced = withoutDefaultNamespace(String(trigger)) === 'placed_block';
  if (isPlaced && !isObject(conditions.state)) return [criterion];
  return variantsOf(conditions, 'state').map((variant) => ({ ...criterion, conditions: variant }));
}

/** Rules compare a single block, so a cauldron needs one rule for each block. */
function splitRule(rule: DataObject): DataObject[] {
  let rules = [rule];
  for (const key of ['input_predicate', 'location_predicate']) {
    rules = rules.flatMap((current) => {
      const predicate = current[key];
      if (!isObject(predicate) || !isSameId(predicate.block, 'cauldron')) return [current];
      return ['minecraft:cauldron', 'minecraft:water_cauldron'].map((block) => ({
        ...current,
        [key]: { ...predicate, block },
      }));
    });
  }
  return rules;
}
