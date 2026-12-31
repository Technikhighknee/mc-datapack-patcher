import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  Literal,
  type Reporter,
  renameKey,
  replaceProperties,
  withoutDefaultNamespace,
} from '#patch-api';
import { convertEquipment } from './equipment.ts';
import { asBoolean, type Place, visitGameObjects } from './game-data.ts';

const RENAMED_FIELDS: Record<string, string> = {
  FallDistance: 'fall_distance',
  HasEgg: 'has_egg',
  LifeTicks: 'life_ticks',
};

/** Positions that used to have one field per axis. */
const POSITIONS: [fields: [string, string, string], name: string][] = [
  [['TileX', 'TileY', 'TileZ'], 'block_pos'],
  [['SleepingX', 'SleepingY', 'SleepingZ'], 'sleeping_pos'],
  [['HomePosX', 'HomePosY', 'HomePosZ'], 'home_pos'],
  [['BoundX', 'BoundY', 'BoundZ'], 'bound_pos'],
  [['AX', 'AY', 'AZ'], 'anchor_pos'],
];

const REMOVED_FIELDS = [
  'CanDuplicate',
  'TravelPosX',
  'TravelPosY',
  'TravelPosZ',
  'TreasurePosX',
  'TreasurePosY',
  'TreasurePosZ',
];

/** Fields of players that moved to `respawn`. They can only be read or tested. */
const RESPAWN_FIELDS = [
  'SpawnX',
  'SpawnY',
  'SpawnZ',
  'SpawnAngle',
  'SpawnDimension',
  'SpawnForced',
];

/** Vectors that are now ignored unless they are complete, with their length. */
const VECTORS: Record<string, number> = { Motion: 3, Pos: 3, Rotation: 2 };

export function convertEntityData(value: DataValue, place: Place, report: Reporter): DataValue {
  if (place.kind === 'storage') return value;
  const isEntity = place.kind === 'entity' || place.component === 'minecraft:entity_data';
  return visitGameObjects(value, isEntity, (object, isEntityObject, property) => {
    if (!isEntityObject) return;
    const id = typeof object.id === 'string' ? withoutDefaultNamespace(object.id) : undefined;
    const entityType = id ?? (property === undefined ? place.entityType : undefined);
    convertEntity(object, { ...place, entityType, ...placeOfProperty(property, place) }, report);
  });
}

function placeOfProperty(property: string | undefined, place: Place): Partial<Place> {
  if (place.mode === 'match') return {};
  // Items merge this data into the entity that they create.
  if (property?.endsWith('entity_data')) return { mode: 'update', component: property };
  // Spawners create new entities, even if the spawner itself already exists.
  return property === 'entity' ? { mode: 'create' } : {};
}

function convertEntity(entity: DataObject, place: Place, report: Reporter): void {
  for (const [from, to] of Object.entries(RENAMED_FIELDS)) rename(entity, from, to);
  if (place.entityType === 'phantom' || entity.AX !== undefined) rename(entity, 'Size', 'size');
  for (const [fields, name] of POSITIONS) joinPosition(entity, fields, name, place, report);
  convertEquipment(entity, place, report);
  convertMinecart(entity, place, report);
  removeFields(entity, REMOVED_FIELDS, place, report);
  if (place.mode === 'match') {
    if (RESPAWN_FIELDS.some((field) => field in entity)) {
      report.unsupported(
        'The spawn point of players moved to `respawn:{pos:[I;x,y,z],angle:0f,dimension:"...",forced:1b}`. Change this test.',
      );
    }
    return;
  }
  completeVectors(entity, place);
  if (place.mode !== 'create') return;
  if (place.entityType === 'area_effect_cloud') keepAreaEffectCloudDefaults(entity, place);
  reportHealth(entity, report);
}

function rename(entity: DataObject, from: string, to: string): void {
  if (to in entity) delete entity[from];
  else renameKey(entity, from, to);
}

function joinPosition(
  entity: DataObject,
  fields: [string, string, string],
  name: string,
  place: Place,
  report: Reporter,
): void {
  const present = fields.filter((field) => entity[field] !== undefined);
  if (present.length === 0) return;
  const coordinates = fields.map((field) => coordinate(entity[field]));
  if (coordinates.includes(undefined)) {
    report.unsupported(
      `The fields ${fields.map((field) => `\`${field}\``).join(', ')} were replaced by \`${name}:[I;x,y,z]\`, which requires all three coordinates.`,
    );
    return;
  }
  const position = place.isFile
    ? coordinates.map(Number)
    : new Literal(`[I;${coordinates.join(',')}]`);
  replaceProperties(
    entity,
    Object.entries(entity).flatMap(([key, value]): [string, DataValue | undefined][] => {
      if (key === present[0]) return [[name, position]];
      return present.includes(key) ? [] : [[key, value]];
    }),
  );
}

/** The text of an integer, which can be a macro placeholder. */
function coordinate(value: DataValue | undefined): string | undefined {
  const number = asNumber(value);
  if (number !== undefined) return String(Math.floor(number));
  return value instanceof Literal ? value.text : undefined;
}

/** `CustomDisplayTile` decided whether the display fields were used. Now they always are. */
function convertMinecart(entity: DataObject, place: Place, report: Reporter): void {
  if (entity.CustomDisplayTile === undefined) return;
  if (place.mode === 'match') {
    removeFields(entity, ['CustomDisplayTile'], place, report);
    return;
  }
  if (asBoolean(entity.CustomDisplayTile) === false) {
    if (place.mode === 'update') {
      report.unsupported(
        '`CustomDisplayTile` was removed. Hide the custom block of a minecart with `/data remove entity ... DisplayState`.',
      );
      return;
    }
    delete entity.DisplayState;
    delete entity.DisplayOffset;
  }
  delete entity.CustomDisplayTile;
}

function removeFields(entity: DataObject, fields: string[], place: Place, report: Reporter): void {
  for (const field of fields) {
    if (entity[field] === undefined) continue;
    if (place.mode === 'match') {
      report.unsupported(
        `The entity field \`${field}\` was removed, so this test never succeeds. Test for something else.`,
      );
    } else delete entity[field];
  }
}

function completeVectors(entity: DataObject, place: Place): void {
  for (const [field, length] of Object.entries(VECTORS)) {
    const vector = entity[field];
    if (!Array.isArray(vector) || vector.length === 0) continue;
    while (vector.length < length) vector.push(place.isFile ? 0 : new Literal('0.0f'));
  }
}

/**
 * Clouds without these fields used to be invisible, start immediately, and disappear in the first
 * tick. The new defaults create a visible cloud that never disappears.
 */
function keepAreaEffectCloudDefaults(entity: DataObject, place: Place): void {
  const defaults: DataObject = {
    Duration: 0,
    Radius: place.isFile ? 0 : new Literal('0.0f'),
    WaitTime: 0,
  };
  if (entity.potion_contents !== undefined) defaults.ReapplicationDelay = 0;
  for (const [field, value] of Object.entries(defaults)) entity[field] ??= value;
}

function reportHealth(entity: DataObject, report: Reporter): void {
  const { attributes, Health } = entity;
  if (Health !== undefined || !Array.isArray(attributes)) return;
  if (attributes.some((entry) => isObject(entry) && isSameId(entry.id, 'max_health'))) {
    report.warning(
      'Entities without `Health` now spawn with their maximum health instead of the default health of their type. Add `Health` if this is not intended.',
    );
  }
}
