import {
  asIntegerList,
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  type Reporter,
  replaceProperties,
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

/**
 * UUIDs were written as text, as two numbers (`UUIDMost` and `UUIDLeast`) or as a compound
 * (`{M:1L,L:2L}`). All of them are arrays of four integers now.
 */
export function convertUuids(compound: DataObject, report: Reporter): void {
  const entries = Object.entries(compound).flatMap(([key, value]): [string, DataValue][] => {
    if (value === undefined) return [];
    const half = /^(.*UUID|LoveCause|ConversionPlayer)(Most|Least)$/.exec(key);
    if (half) return convertHalf(compound, key, half[1]!, value, report);
    const name = RENAMED_FIELDS[key] ?? key;
    if (TEXT_FIELDS.includes(key) && typeof value === 'string') {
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

/** Player heads store their profile in `SkullOwner`, as items already did. */
export function convertSkullOwner(compound: DataObject, report: Reporter): void {
  const { Owner, SkullOwner } = compound;
  const isProfile =
    isObject(Owner) && ['Id', 'Name', 'Properties'].some((property) => property in Owner);
  if (isProfile && SkullOwner === undefined) {
    replaceProperties(
      compound,
      Object.entries(compound).map(([key, value]) => [key === 'Owner' ? 'SkullOwner' : key, value]),
    );
  }
  const profile = compound.SkullOwner;
  if (!isObject(profile) || typeof profile.Id !== 'string') return;
  const uuid = parseUuid(profile.Id);
  if (uuid) profile.Id = uuid;
  else reportInvalid('Id', report);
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
  return isFirst ? [[RENAMED_FIELDS[field] ?? field, uuid]] : [];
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
  if (asIntegerList(compound.Owner)?.length === 4) return compound.Owner as Literal;
  return fromNumbers(compound.M, compound.L);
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
