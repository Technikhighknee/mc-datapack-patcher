import {
  type Change,
  type DataObject,
  isObject,
  isSameId,
  reference,
  type Successors,
  type,
  type Usage,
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
type BoatKind = 'boat' | 'chest_boat';

const SUCCESSORS: Record<BoatKind, Successors> = {
  boat: { ids: WOODS.map((wood) => boatId('boat', wood)), tag: 'minecraft:boat' },
  // The game has no tag for boats with a chest.
  chest_boat: { ids: WOODS.map((wood) => boatId('chest_boat', wood)) },
};
const TYPE_ADVICE =
  'Boats no longer have a `Type`. Every wood has an entity type of its own, such as `oak_boat`, which cannot be changed afterwards.';

export const BOAT_CHANGES: Change[] = [
  {
    title: 'Boats have one entity type per wood instead of the property `Type`',
    at: type('Boat'),
    update: convertBoat,
    replaced: { Type: TYPE_ADVICE },
    mentions: ['boat', 'chest_boat', 'Type'],
  },
  {
    title: 'The entity types `boat` and `chest_boat` were split into one type per wood',
    at: reference('entity_type'),
    becomes: { ...SUCCESSORS },
  },
  {
    title: 'Entity predicates check the entity type instead of the `boat` sub-predicate',
    at: type('OldEntityPredicate'),
    update: convertPredicate,
    mentions: ['boat', 'chest_boat'],
  },
];

function boatId(kind: BoatKind, wood: string): string {
  const vehicle = wood === 'bamboo' ? 'raft' : 'boat';
  return `minecraft:${wood}_${kind === 'boat' ? '' : 'chest_'}${vehicle}`;
}

function kindOf({ id, type }: DataObject): BoatKind | undefined {
  const name = id ?? type;
  if (isSameId(name, 'boat')) return 'boat';
  return isSameId(name, 'chest_boat') ? 'chest_boat' : undefined;
}

function convertBoat(boat: DataObject, { isPattern, report }: Usage): void {
  const kind = kindOf(boat);
  const { Type } = boat;
  // The game reads unknown types as oak. Patterns without a type match every wood.
  if (Type === undefined && (isPattern || !kind)) return;
  if (!kind || (Type !== undefined && typeof Type !== 'string') || String(Type).includes('$(')) {
    report.unsupported(TYPE_ADVICE);
    return;
  }
  const isKnown = typeof Type === 'string' && WOODS.includes(Type);
  boat.id = boatId(kind, isKnown ? Type : 'oak');
  delete boat.Type;
}

function convertPredicate(predicate: DataObject, { report, createTag }: Usage): void {
  const details = predicate.type_specific;
  if (!isObject(details) || !isSameId(details.type, 'boat')) return;
  const wood = String(details.variant);
  const kind = kindOf(predicate);
  if (!WOODS.includes(wood) || (predicate.type !== undefined && !kind)) {
    report.unsupported(
      'The `boat` entity sub-predicate was removed. Check the entity type instead.',
    );
    return;
  }
  delete predicate.type_specific;
  predicate.type = kind
    ? boatId(kind, wood)
    : createTag('entity_type', [boatId('boat', wood), boatId('chest_boat', wood)]);
}
