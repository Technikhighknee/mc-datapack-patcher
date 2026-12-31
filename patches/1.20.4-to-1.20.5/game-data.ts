import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  Literal,
  replaceProperties,
  withoutDefaultNamespace,
} from '#patch-api';
import { type Conversion, convertCompletely, reportOmittedDefault } from './conversion.ts';
import { convertEffects, convertPotionContents } from './effects.ts';
import { ITEM_FIELDS, REMOVED_POTION_MESSAGE, RENAMED_FIELDS } from './game-fields.ts';
import { BANNER_PATTERNS, currentAttributeId, currentItemId, DYE_COLORS } from './identifiers.ts';
import { convertItemTag, convertProfile } from './item-tag.ts';
import { convertParticle } from './particles.ts';
import { convertPosition } from './positions.ts';
import { isMacro, parseData, stringifySnbt, toInteger } from './snbt.ts';
import { convertTextString } from './text-components.ts';

const CHESTED_HORSES = ['donkey', 'llama', 'mule', 'trader_llama'];
/** The inventory slots of the saddle and the armor, which used to precede the chest. */
const HORSE_EQUIPMENT_SLOTS = 2;

/**
 * Converts item stacks, entities and block entities at any depth.
 *
 * @param field the property that contains the value, which identifies items without an `id`
 */
export function convertGameData(value: DataValue, conversion: Conversion, field = ''): DataValue {
  if (typeof value === 'string') return convertTextString(value, conversion);
  if (Array.isArray(value)) {
    return value
      .filter((item) => conversion.isFilter || !isEmptySlot(item))
      .map((item) => convertGameData(item, conversion, field));
  }
  if (!isObject(value)) return value;
  if (isItemStack(value, field)) return convertItemStack(value, conversion);
  if (!conversion.isCustom) return convertEntity(value, undefined, conversion);
  replaceProperties(
    value,
    Object.entries(value).map(([key, child]) => [key, convertGameData(child!, conversion, key)]),
  );
  return value;
}

/** Converts data that is written as a string and compared with the data of the game. */
export function convertFilterText(text: string, conversion: Conversion): string {
  const data = parseData(text);
  if (data === undefined) return text;
  const before = stringifySnbt(data);
  const after = convertCompletely(conversion.report, (report) =>
    stringifySnbt(convertGameData(data, { ...conversion, report, isFilter: true })),
  );
  return after === undefined || before === after ? text : after;
}

function isItemStack(object: DataObject, field: string): boolean {
  const hasTag = isObject(object.tag) || isMacro(object.tag);
  if (ITEM_FIELDS.has(field)) return hasTag || 'Count' in object || typeof object.id === 'string';
  const hasId = typeof object.id === 'string' || isMacro(object.id);
  return hasId && (hasTag || 'Count' in object);
}

function isEmptyStack(stack: DataObject): boolean {
  return isSameId(stack.id, 'air') || asNumber(stack.Count) === 0;
}

function isEmptySlot(value: DataValue): boolean {
  return isObject(value) && 'Slot' in value && 'Count' in value && isEmptyStack(value);
}

export function convertItemStack(stack: DataObject, conversion: Conversion): DataObject {
  if (isEmptyStack(stack)) {
    if (!conversion.isFilter) return {};
    reportOmittedDefault('an empty item stack', conversion);
    return stack;
  }
  const id = typeof stack.id === 'string' ? currentItemId(stack.id) : stack.id;
  const converted: DataObject = {};
  for (const [key, value] of Object.entries(stack)) {
    if (value === undefined) continue;
    if (key === 'id') converted.id = id;
    else if (key === 'Count') converted.count = toInteger(value);
    else if (key !== 'tag') converted[key] = convertGameData(value, conversion, key);
    else if (isObject(value)) {
      const itemId = typeof id === 'string' ? id : undefined;
      const components = convertItemTag(value, itemId, conversion);
      if (Object.keys(components).length > 0) converted.components = components;
    } else {
      conversion.report.unsupported(
        'The `tag` of an item became `components`, which use a different format. The data in this macro argument must be converted where it is defined.',
      );
      converted.tag = value;
    }
  }
  return converted;
}

/** Converts the data of an entity, a block entity or any other object. */
export function convertEntity(
  data: DataObject,
  entityType: string | undefined,
  conversion: Conversion,
): DataObject {
  const id = entityType ?? (typeof data.id === 'string' ? data.id : undefined);
  const type = id === undefined ? undefined : withoutDefaultNamespace(id);
  const entity: DataObject = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || isOmitted(key, value, conversion)) continue;
    const [name, converted] = convertField(key, value, conversion);
    entity[name] = converted;
  }
  convertPotionFields(entity, type, conversion);
  if (type !== undefined && CHESTED_HORSES.includes(type)) shiftChestSlots(entity);
  if (!conversion.isFilter && ('ArmorItem' in data || 'DecorItem' in data)) {
    // Horses always dropped their armor, unlike other mobs with the new field.
    entity.body_armor_drop_chance = new Literal('2.0f');
  }
  replaceProperties(data, Object.entries(entity));
  return data;
}

/** Values that were ignored and are an error now. */
function isOmitted(key: string, value: DataValue, { isFilter }: Conversion): boolean {
  if (isFilter) return false;
  // Trades without a second item.
  if (key === 'buyB') return isObject(value) && (value.id === undefined || isEmptyStack(value));
  // Area effect clouds use this particle in the color of their potion by default.
  return (
    key === 'Particle' &&
    typeof value === 'string' &&
    /^(minecraft:)?(ambient_)?entity_effect$/.test(value)
  );
}

function convertField(key: string, value: DataValue, conversion: Conversion): [string, DataValue] {
  const renamed = Object.hasOwn(RENAMED_FIELDS, key) ? RENAMED_FIELDS[key] : undefined;
  if (renamed !== undefined && isObject(value)) {
    return [renamed, convertPosition(convertGameData(value, conversion, key), conversion)];
  }
  if (Array.isArray(value)) {
    if (key === 'active_effects') return [key, convertEffects(value, conversion)];
    if (key === 'Patterns') return ['patterns', value.map(convertBannerPattern)];
    if (key === 'Bees') return ['bees', value.map((bee) => convertBee(bee, conversion))];
    if (key === 'Attributes') value.forEach(renameAttribute);
  }
  // Markers have no other data than that of the datapack.
  if (key === 'data') return [key, convertGameData(value, { ...conversion, isCustom: true }, key)];
  if (key === 'SkullOwner' || (key === 'ExtraType' && typeof value === 'string'))
    return ['profile', convertProfile(value)];
  if (key === 'Particle' && typeof value === 'string') {
    return [key, convertParticle(value, conversion) ?? value];
  }
  return [key, convertGameData(value, conversion, key)];
}

function convertBannerPattern(layer: DataValue): DataValue {
  if (!isObject(layer)) return layer;
  const { Pattern, Color, ...rest } = layer;
  const converted = rest;
  if (typeof Pattern === 'string') converted.pattern = BANNER_PATTERNS[Pattern] ?? Pattern;
  if (Color !== undefined) converted.color = DYE_COLORS[asNumber(Color) ?? 0] ?? 'white';
  return converted;
}

function convertBee(bee: DataValue, conversion: Conversion): DataValue {
  if (!isObject(bee)) return bee;
  const names: Record<string, string> = {
    EntityData: 'entity_data',
    TicksInHive: 'ticks_in_hive',
    MinOccupationTicks: 'min_ticks_in_hive',
  };
  return Object.fromEntries(
    Object.entries(bee).map(([key, value]) => [
      names[key] ?? key,
      convertGameData(value!, conversion),
    ]),
  );
}

function renameAttribute(attribute: DataValue): void {
  if (isObject(attribute) && typeof attribute.Name === 'string') {
    attribute.Name = currentAttributeId(attribute.Name);
  }
}

function shiftChestSlots(entity: DataObject): void {
  if (!Array.isArray(entity.Items)) return;
  for (const item of entity.Items) {
    const slot = isObject(item) ? asNumber(item.Slot) : undefined;
    if (slot === undefined) continue;
    (item as DataObject).Slot = new Literal(`${slot - HORSE_EQUIPMENT_SLOTS}b`);
  }
}

/** Area effect clouds and arrows stored their potion in the entity itself. */
function convertPotionFields(
  entity: DataObject,
  type: string | undefined,
  conversion: Conversion,
): void {
  if (type === 'area_effect_cloud' || (type === undefined && isAreaEffectCloud(entity))) {
    const { Potion: potion, Color: color, effects } = entity;
    if (potion === undefined && color === undefined && effects === undefined) return;
    delete entity.Potion;
    delete entity.Color;
    delete entity.effects;
    entity.potion_contents = convertPotionContents({ potion, color, effects }, conversion);
  } else if (type === 'arrow' || (type === undefined && 'custom_potion_effects' in entity)) {
    convertArrowPotion(entity, conversion);
  } else if (type === undefined && typeof entity.Potion === 'string') {
    conversion.report.unsupported(REMOVED_POTION_MESSAGE);
  }
}

function isAreaEffectCloud(entity: DataObject): boolean {
  const hasPotion = 'Potion' in entity || 'effects' in entity || 'Color' in entity;
  return hasPotion && ['Particle', 'Radius', 'ReapplicationDelay'].some((key) => key in entity);
}

/** Tipped arrows now take their effects from the item that is picked up. */
function convertArrowPotion(arrow: DataObject, conversion: Conversion): void {
  const { Potion: potion, custom_potion_effects: effects } = arrow;
  const color = arrow.Color ?? arrow.CustomPotionColor;
  if (potion === undefined && effects === undefined && color === undefined) return;
  for (const key of ['Potion', 'custom_potion_effects', 'Color', 'CustomPotionColor']) {
    delete arrow[key];
  }
  const contents = convertPotionContents(
    { potion, effects, color: asNumber(color) === -1 ? undefined : color },
    conversion,
  );
  if (Object.keys(contents).length === 0) return;
  const defaults: DataObject = conversion.isFilter
    ? {}
    : { id: 'minecraft:tipped_arrow', count: 1 };
  const item: DataObject = isObject(arrow.item) ? arrow.item : defaults;
  const components = isObject(item.components) ? item.components : {};
  arrow.item = { ...item, components: { ...components, 'minecraft:potion_contents': contents } };
}
