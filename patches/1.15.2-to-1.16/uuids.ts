import {
  asNumber,
  type Change,
  type Command,
  type CommandLocation,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  parseStructuredArgument,
  type Reporter,
  renderStructuredArgument,
  replaceProperties,
  type,
  type Usage,
} from '#patch-api';

/** Fields that also got a new name. All other UUID fields keep theirs. */
const RENAMED_FIELDS: Record<string, string> = {
  OwnerUUID: 'Owner',
  TrustedUUIDs: 'Trusted',
  target_uuid: 'Target',
  owner: 'Owner',
  HurtBy: 'AngryAt',
};

/** Fields that contained a UUID as text. */
const TEXT_FIELDS = ['OwnerUUID', 'HurtBy'];

/** Fields that contained a UUID as a compound with the numbers `L` and `M`. */
const COMPOUND_FIELDS = ['Owner', 'owner', 'Thrower', 'Target', 'target_uuid'];

/** Fields that consisted of two numbers, such as `UUIDMost` and `UUIDLeast`. */
const SPLIT_FIELDS = ['UUID', 'OwnerUUID', 'LoveCause', 'ConversionPlayer', 'Attach', 'Target'];

const SPLIT_FIELD = new RegExp(`^(${SPLIT_FIELDS.join('|')})(Most|Least)$`);

const nameOf = (field: string): string => RENAMED_FIELDS[field] ?? field;

const MENTIONS = [
  ...SPLIT_FIELDS.flatMap((field) => [`${field}Most`, `${field}Least`]),
  ...Object.keys(RENAMED_FIELDS),
  ...COMPOUND_FIELDS,
];

const PATHS = Object.fromEntries([
  ...SPLIT_FIELDS.flatMap((field) =>
    ['Most', 'Least'].map((half) => [`${field}${half}`, { path: nameOf(field) }]),
  ),
  ...COMPOUND_FIELDS.flatMap((field) =>
    ['.M', '.L', '.OwnerUUIDMost', '.OwnerUUIDLeast', ''].map((half) => [
      field + half,
      { path: nameOf(field) },
    ]),
  ),
  ...TEXT_FIELDS.map((field) => [field, { path: nameOf(field) }]),
  ['TrustedUUIDs', { path: 'Trusted' }],
]);

export const uuidChanges: Change[] = [
  {
    title: 'UUIDs of entities, modifiers and conduits are arrays of four integers',
    at: [
      type('EntityBase'),
      type('AttributeModifier'),
      type('PlayerReputationPart'),
      type('RootVehicle'),
      type('Conduit'),
    ],
    update: convertUuids,
    paths: PATHS,
    mentions: MENTIONS,
  },
  {
    title: 'The UUID of the entity that holds a leash is an array of four integers',
    at: type('EntityBase'),
    update: ({ Leash }, usage) => {
      if (isObject(Leash)) convertUuids(Leash, usage);
    },
    paths: { 'Leash.UUIDMost': { path: 'Leash.UUID' }, 'Leash.UUIDLeast': { path: 'Leash.UUID' } },
    mentions: ['Leash'],
  },
  {
    title: 'Player heads store their profile in `SkullOwner`',
    at: type('Skull'),
    rename: { Owner: 'SkullOwner' },
  },
  {
    title: 'The `Id` of profiles is an array of four integers',
    at: type('SkullOwner'),
    values: {
      Id: {
        convert: (id, { report }) => {
          const uuid = typeof id === 'string' ? parseUuid(id) : undefined;
          if (typeof id === 'string' && !uuid) reportInvalid('Id', report);
          return uuid ?? id;
        },
      },
    },
  },
];

const TWO_TO_32 = 2 ** 32;

const ONLY_HALF =
  'UUIDs are arrays of four integers now, so a command cannot write one half of them. Write the complete UUID, for example `UUID:[I;1,2,3,4]`.';

/**
 * Converts commands that use one half of a UUID as a number, usually as a short identifier. The
 * first and the third integer are the higher digits of the two halves, which are all that is left
 * of them in a score. Runs before other changes, while the commands have their old form.
 */
export function convertHalves(command: Command, { report }: CommandLocation): void {
  const { name, args } = command;
  if (name === 'execute') {
    command.args = args.flatMap((argument, index) =>
      args[index - 1] === 'as' ? checkOwner(argument) : [argument],
    );
    const isWritten = args.some(
      (argument, index) =>
        args[index - 2] === 'entity' && args[index - 4] === 'store' && halfOf(argument),
    );
    if (isWritten) report.unsupported(ONLY_HALF);
    return;
  }
  const path = args.findIndex(
    (argument, index) => args[index - 2] === 'entity' && halfOf(argument),
  );
  if (path === -1) return;
  const half = halfOf(args[path]!)!;
  if (args[0] === 'get') {
    args[path] = half;
    args[path + 1] = String(Number(args[path + 1] ?? 1) * TWO_TO_32);
  }
}

const NO_OWNER = /^\{\s*"?OwnerUUID"?\s*:\s*(?:""|'')\s*\}$/;

/**
 * Animals without an owner stored an empty text, and nothing now. Selectors cannot check this, so
 * `as @e[nbt=!{OwnerUUID:""}]` tests every entity on its own.
 */
function checkOwner(text: string): string[] {
  const selector = parseStructuredArgument(text);
  const conditions = selector.brackets ?? [];
  const isCheck = ({ key, value }: { key: string; value: string }) =>
    key.trim() === 'nbt' && NO_OWNER.test(value.trim().replace(/^!\s*/, ''));
  const check = conditions.find(isCheck);
  // The limit counted only the entities that match.
  const isLimited =
    /^@[pr]$/.test(selector.head) || conditions.some(({ key }) => key.trim() === 'limit');
  if (!check || isLimited) return [text];
  const others = conditions.filter((entry) => entry !== check);
  if (others[0]) others[0] = { ...others[0], separator: conditions[0]!.separator };
  const brackets = others.length > 0 ? others : undefined;
  const kind = check.value.includes('!') ? 'if' : 'unless';
  return [
    renderStructuredArgument({ ...selector, brackets }),
    ...[kind, 'data', 'entity', '@s', nameOf('OwnerUUID')],
  ];
}

/** Returns the path of the higher digits, e.g. `UUID[0]` for `UUIDMost`. */
function halfOf(path: string): string | undefined {
  const [, parent = '', name = ''] = /^(.*\.)?([^.]+)$/.exec(path) ?? [];
  const [, field, half] = SPLIT_FIELD.exec(name) ?? [];
  if (field) return `${parent}${nameOf(field)}[${half === 'Most' ? 0 : 2}]`;
  const owner = parent.slice(0, -1);
  const isCompound = COMPOUND_FIELDS.includes(owner) && /^[ML]$/.test(name);
  return isCompound ? `${nameOf(owner)}[${name === 'M' ? 0 : 2}]` : undefined;
}

/**
 * UUIDs were written as text, as two numbers (`UUIDMost` and `UUIDLeast`) or as a compound
 * (`{M:1L,L:2L}`). All of them are arrays of four integers now.
 */
function convertUuids(compound: DataObject, { isPattern, report }: Usage): void {
  const entries = Object.entries(compound).flatMap(([key, value]): [string, DataValue][] => {
    if (value === undefined) return [];
    const half = SPLIT_FIELD.exec(key);
    if (half) return convertHalf(compound, key, half[1]!, value, report);
    const name = nameOf(key);
    if (TEXT_FIELDS.includes(key) && typeof value === 'string') {
      if (value === '' && isPattern) {
        report.unsupported(
          `Entities without an owner or enemy no longer store an empty \`${key}\`. Use \`execute unless data entity @s ${name}\` to find them.`,
        );
        return [[key, value]];
      }
      return convertText(key, name, value, report);
    }
    if (COMPOUND_FIELDS.includes(key) && isObject(value)) {
      const uuid = uuidOf(value);
      if (uuid) return [[name, uuid]];
    }
    if (key === 'TrustedUUIDs' && Array.isArray(value)) {
      return [[name, value.map((uuid) => (isObject(uuid) && uuidOf(uuid)) || uuid)]];
    }
    return [[key, value]];
  });
  replaceProperties(compound, entries);
}

/** Merges `UUIDMost` and `UUIDLeast` at the position of the first one. */
function convertHalf(
  compound: DataObject,
  key: string,
  field: string,
  value: DataValue,
  report: Reporter,
): [string, DataValue][] {
  const uuid = fromNumbers(compound[`${field}Most`], compound[`${field}Least`]);
  if (!uuid) {
    report.unsupported(
      `\`${key}\` cannot be converted, because UUIDs are arrays of four integers now. Write the complete UUID, for example \`UUID:[I;1,2,3,4]\`.`,
    );
    return [[key, value]];
  }
  const isFirst = Object.keys(compound).find((name) => name.startsWith(field)) === key;
  return isFirst ? [[nameOf(field), uuid]] : [];
}

function convertText(
  key: string,
  name: string,
  value: string,
  report: Reporter,
): [string, DataValue][] {
  // An empty text meant that there is no such entity.
  if (value === '') return [];
  const uuid = parseUuid(value);
  if (uuid) return [[name, uuid]];
  reportInvalid(key, report);
  return [[key, value]];
}

function reportInvalid(key: string, report: Reporter): void {
  report.unsupported(
    `\`${key}\` contains no valid UUID. Write it as an array of four integers, for example \`[I;1,2,3,4]\`.`,
  );
}

/** Reads `{M:1L,L:2L}`. Llama spit used `{OwnerUUIDMost:1L,OwnerUUIDLeast:2L}` instead. */
function uuidOf(compound: DataObject): Literal | undefined {
  return (
    fromNumbers(compound.M, compound.L) ??
    fromNumbers(compound.OwnerUUIDMost, compound.OwnerUUIDLeast)
  );
}

function fromNumbers(
  most: DataValue | undefined,
  least: DataValue | undefined,
): Literal | undefined {
  const high = asBigInt(most);
  const low = asBigInt(least);
  return high === undefined || low === undefined ? undefined : toIntegerArray(high, low);
}

function parseUuid(text: string): Literal | undefined {
  const parts = text.split('-');
  if (parts.length !== 5 || !parts.every((part) => /^[0-9a-f]{1,12}$/i.test(part)))
    return undefined;
  // Java accepts shortened UUIDs such as 0-0-1-0-2.
  const lengths = [8, 4, 4, 4, 12];
  const hex = parts.map((part, index) =>
    part.padStart(lengths[index]!, '0').slice(-lengths[index]!),
  );
  const digits = hex.join('');
  return toIntegerArray(BigInt(`0x${digits.slice(0, 16)}`), BigInt(`0x${digits.slice(16)}`));
}

function toIntegerArray(high: bigint, low: bigint): Literal {
  const integers = [high >> 32n, high, low >> 32n, low].map((part) => BigInt.asIntN(32, part));
  return new Literal(`[I;${integers.join(',')}]`);
}

/** 64-bit integers do not fit into JavaScript numbers. */
function asBigInt(value: DataValue | undefined): bigint | undefined {
  if (value instanceof Literal) {
    const match = /^([+-]?\d+)l?$/i.exec(value.text);
    return match ? BigInt(match[1]!) : undefined;
  }
  const number = asNumber(value);
  return Number.isSafeInteger(number) ? BigInt(number!) : undefined;
}
