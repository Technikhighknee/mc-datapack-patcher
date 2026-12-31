import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  mapEmbeddedData,
  parseStructuredArgument,
  type Reporter,
  renderStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';

const WOODS = [
  'oak',
  'spruce',
  'birch',
  'jungle',
  'acacia',
  'cherry',
  'dark_oak',
  'mangrove',
  'bamboo',
];

/** The vanilla tag that contains all boats without a chest. There is none for chest boats. */
const BOAT_TAG = '#minecraft:boat';
const CHEST_BOATS = WOODS.map((wood) => boatId('chest_boat', wood)!);

type BoatKind = 'boat' | 'chest_boat';

function boatKind(id: DataValue | undefined): BoatKind | undefined {
  if (isSameId(id, 'boat')) return 'boat';
  return isSameId(id, 'chest_boat') ? 'chest_boat' : undefined;
}

function boatId(kind: BoatKind, wood: DataValue | undefined): string | undefined {
  if (typeof wood !== 'string' || !WOODS.includes(wood)) return undefined;
  const vehicle = wood === 'bamboo' ? 'raft' : 'boat';
  return `minecraft:${wood}_${kind === 'boat' ? '' : 'chest_'}${vehicle}`;
}

/** Converts entity predicates, including the removed `boat` sub-predicate. */
export function convertBoatPredicate(object: DataObject, report: Reporter): void {
  const details = object.type_specific;
  if (isObject(details) && isSameId(details.type, 'boat')) {
    const id = boatId(boatKind(object.type) ?? 'boat', details.variant);
    if (!id || (object.type !== undefined && !boatKind(object.type))) {
      report.unsupported(
        'The `boat` entity sub-predicate was removed. Check the entity type instead.',
      );
      return;
    }
    if (object.type === undefined) {
      report.warning(
        'This predicate matched boats with and without chests. It now only matches boats without a chest.',
      );
    }
    delete object.type_specific;
    object.type = id;
    return;
  }
  if ('variant' in object) return; // The sub-predicate itself, handled through its parent.
  if (Array.isArray(object.type)) object.type = object.type.flatMap(expandBoat);
  else if (isSameId(object.type, 'boat')) object.type = BOAT_TAG;
  else if (isSameId(object.type, 'chest_boat')) object.type = CHEST_BOATS;
}

function expandBoat(id: DataValue): DataValue[] {
  const kind = boatKind(id);
  return kind ? WOODS.map((wood) => boatId(kind, wood)!) : [id];
}

export function convertBoatTag(tag: DataValue): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  tag.values = tag.values.flatMap(expandBoat);
}

/** Converts entities stored in data, such as passengers: `{id:"boat",Type:"spruce"}`. */
export function convertBoatData(entity: DataObject): void {
  const kind = boatKind(entity.id);
  if (!kind) return;
  entity.id = boatId(kind, entity.Type) ?? boatId(kind, 'oak')!;
  delete entity.Type;
}

export function convertBoatCommand(command: Command, { report }: { report: Reporter }): void {
  if (withoutDefaultNamespace(command.name) === 'summon') convertSummon(command);
  command.args = command.args.map((argument, index) =>
    index < command.freeTextStart && argument.startsWith('@')
      ? convertSelector(argument, report)
      : argument,
  );
}

/** `/summon <entity> [<x> <y> <z>] [<nbt>]` */
function convertSummon({ args }: Command): void {
  const kind = boatKind(args[0]);
  if (!kind) return;
  let id = boatId(kind, 'oak')!;
  if (args[4] !== undefined) {
    args[4] = mapEmbeddedData(args[4], (data) => {
      if (!isObject(data)) return data;
      id = boatId(kind, data.Type) ?? id;
      delete data.Type;
      return data;
    });
  }
  args[0] = id;
}

function convertSelector(selector: string, report: Reporter): string {
  const structured = parseStructuredArgument(selector);
  const entries = structured.brackets ?? [];
  let hasBoat = false;
  structured.brackets = entries.flatMap((entry) => {
    const isExcluded = entry.value.startsWith('!');
    const kind = entry.key.trim() === 'type' ? boatKind(entry.value.replace(/^!/, '')) : undefined;
    if (!kind) return [entry];
    hasBoat = true;
    if (kind === 'boat') return [{ ...entry, value: (isExcluded ? '!' : '') + BOAT_TAG }];
    if (isExcluded) {
      return CHEST_BOATS.map((id, index) => ({
        ...entry,
        separator: index === 0 ? entry.separator : ',',
        value: `!${id}`,
      }));
    }
    report.unsupported(
      'The entity type `chest_boat` was split into one type per wood. Create an entity type tag and select it with `type=#...`.',
    );
    return [entry];
  });
  if (
    hasBoat &&
    entries.some((entry) => entry.key.trim() === 'nbt' && /\bType\b/.test(entry.value))
  ) {
    report.unsupported(
      'Boats no longer have a `Type` field. Select the entity type of the wood instead.',
    );
  }
  return structured.brackets.length === 0 ? selector : renderStructuredArgument(structured);
}
