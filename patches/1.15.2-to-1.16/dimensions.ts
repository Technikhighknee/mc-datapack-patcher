import {
  asNumber,
  type Change,
  type Command,
  type CommandLocation,
  type DataObject,
  isObject,
  isSameId,
  mapEmbeddedData,
  parseStructuredArgument,
  renderStructuredArgument,
  type,
  type Usage,
} from '#patch-api';

const DIMENSIONS = new Map([
  [-1, 'minecraft:the_nether'],
  [0, 'minecraft:overworld'],
  [1, 'minecraft:the_end'],
]);

const NO_DIMENSION =
  'Only players store their `Dimension` now, so this condition never matches other entities. Select them with `execute in <dimension>` and a selector that has a `distance` or `x`, `y`, `z`, `dx`, `dy`, `dz`.';

const ENTITY_PREDICATE = 'OldEntityPredicate';

export const dimensionChanges: Change[] = [
  {
    title: 'The `Dimension` of players is an identifier, and other entities do not store it',
    at: type('EntityBase'),
    update: convertDimension,
    mentions: ['Dimension'],
  },
  {
    title: 'Predicates for other entities check the dimension of the location instead of the data',
    at: type(ENTITY_PREDICATE),
    update: checkLocation,
    mentions: ['Dimension'],
  },
];

function inDimension(dimension: string): DataObject {
  return {
    condition: 'minecraft:entity_properties',
    entity: 'this',
    predicate: { location: { dimension } },
  };
}

function convertDimension(entity: DataObject, usage: Usage): void {
  const dimension = DIMENSIONS.get(asNumber(entity.Dimension) ?? Number.NaN);
  if (!dimension || !usage.isPattern) return;
  const predicate = usage.parents.findLast(({ types }) => types.includes(ENTITY_PREDICATE))?.value;
  if (usage.isA?.('Player') || predicate) {
    entity.Dimension = dimension;
    if (predicate && predicate.type === undefined) {
      usage.report.warning(
        'Only players store their `Dimension` now, so this predicate no longer matches other entities. Check the `dimension` of their `location` instead.',
      );
    }
  } else if (usage.checkInstead && usage.parents.length === 0) {
    delete entity.Dimension;
    usage.checkInstead(inDimension(dimension));
  } else usage.report.unsupported(NO_DIMENSION);
}

function checkLocation(predicate: DataObject): void {
  const { type: entityType } = predicate;
  if (typeof predicate.nbt !== 'string' || entityType === undefined) return;
  if (isSameId(entityType, 'player')) return;
  let dimension: string | undefined;
  let isEmpty = false;
  const nbt = mapEmbeddedData(predicate.nbt, (data) => {
    if (!isObject(data) || typeof data.Dimension !== 'string') return data;
    dimension = data.Dimension;
    delete data.Dimension;
    isEmpty = Object.keys(data).length === 0;
    return data;
  });
  if (dimension === undefined) return;
  const { location } = predicate;
  if (isEmpty) delete predicate.nbt;
  else predicate.nbt = nbt;
  predicate.location = { ...(isObject(location) ? location : {}), dimension };
}

const VALUE = 'storage datapack_patcher:dimension value';

/** The number of arguments after `store result`, including the kind of the target. */
const STORE_LENGTH: Record<string, number> = {
  score: 3,
  bossbar: 3,
  entity: 5,
  block: 7,
  storage: 5,
};

/**
 * Commands that read the number of a dimension, such as
 * `execute store result score @s dimension run data get entity @s Dimension`, find it with
 * predicates instead. Runs before other changes, while the commands have their old form.
 */
export function convertDimensionReads(
  command: Command,
  location: CommandLocation,
  next?: Command,
): void {
  if (command.name === 'execute') command.args = selectByData(command.args);
  if (command.name === 'data') {
    const { args } = command;
    const target = sourceOf(args);
    if (!target) return;
    const copy = `data ${[...args.slice(0, -3), ...VALUE.split(' ')].join(' ')}`;
    command.name = 'function';
    command.args = [location.createFunction([...findDimension([], target, location), copy])];
    return;
  }
  const store = command.args.indexOf('store');
  if (next?.name !== 'data' || next.args[0] !== 'get' || store === -1) return;
  const [, kind, target, path, scale] = next.args;
  if (kind !== 'entity' || target === undefined || path !== 'Dimension') return;
  const before = command.args.slice(0, store);
  const inner = command.args.slice(store, -1);
  const get = `data get ${VALUE}${scale === undefined ? '' : ` ${scale}`}`;
  const call = location.createFunction([
    ...findDimension(withoutStores(inner), target, location),
    `execute ${inner.join(' ')} run ${get}`,
  ]);
  if (before.length === 0) {
    command.name = 'function';
    command.args = [call];
  } else command.args = [...before, 'run', 'function', call];
  next.name = '';
  next.args = [];
}

/** Returns the entity of `data modify ... from entity <target> Dimension`. */
function sourceOf(args: readonly string[]): string | undefined {
  const [from, kind, target, path] = args.slice(-4);
  const isRead = from === 'from' && kind === 'entity' && path === 'Dimension';
  return isRead ? target : undefined;
}

function findDimension(
  subcommands: readonly string[],
  target: string,
  { createPredicate }: CommandLocation,
): string[] {
  const set = (value: number) => `data modify ${VALUE} set value ${value}`;
  const others = [...DIMENSIONS].filter(([number]) => number !== 0);
  return [
    set(0),
    ...others.map(([number, dimension]) => {
      const predicate = createPredicate('in_dimension', inDimension(dimension));
      // A selector uses the dimension of the entity, and `if predicate` the one of the command.
      const test = ['as', target, 'if', 'entity', `@s[predicate=${predicate}]`];
      const context = [...subcommands, ...test].join(' ');
      return `execute ${context} run ${set(number)}`;
    }),
  ];
}

function withoutStores(subcommands: readonly string[]): string[] {
  const rest = [...subcommands];
  for (let index = rest.indexOf('store'); index !== -1; index = rest.indexOf('store')) {
    rest.splice(index, 2 + (STORE_LENGTH[rest[index + 2] ?? ''] ?? 0));
  }
  return rest;
}

/** `if data entity @s {Dimension:-1}` means the same as `if entity @s[nbt={Dimension:-1}]`. */
function selectByData(args: readonly string[]): string[] {
  const result = [...args];
  for (const [index, argument] of args.entries()) {
    const [kind, target, path] = args.slice(index + 1);
    const isTest = argument === 'data' && /^(?:if|unless)$/.test(args[index - 1] ?? '');
    if (!isTest || kind !== 'entity' || !target?.startsWith('@')) continue;
    if (!/^\{.*\bDimension\s*:/.test(path ?? '')) continue;
    const selector = parseStructuredArgument(target);
    const others = selector.brackets ?? [];
    selector.brackets = [
      ...others,
      { separator: others.length > 0 ? ',' : '', key: 'nbt', operator: '=', value: path! },
    ];
    result.splice(index, 4, 'entity', renderStructuredArgument(selector), '', '');
  }
  return result.filter((argument) => argument !== '');
}
