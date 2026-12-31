import {
  asNumber,
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  mapEmbeddedData,
  type Reporter,
  replaceProperties,
} from '#patch-api';
import { mapDataPaths } from './data-paths.ts';
import { EFFECT_IDS } from './effect-ids.ts';

/** Lists of effects in entities and items. */
const EFFECT_LISTS: Record<string, string> = {
  ActiveEffects: 'active_effects',
  CustomPotionEffects: 'custom_potion_effects',
  Effects: 'effects',
};
const EFFECT_PROPERTIES: Record<string, string> = {
  Id: 'id',
  Ambient: 'ambient',
  Amplifier: 'amplifier',
  Duration: 'duration',
  ShowParticles: 'show_particles',
  ShowIcon: 'show_icon',
  HiddenEffect: 'hidden_effect',
  FactorCalculationData: 'factor_calculation_data',
  // Suspicious stews used different names.
  EffectId: 'id',
  EffectDuration: 'duration',
};
const BEACON_PROPERTIES: Record<string, string> = {
  Primary: 'primary_effect',
  Secondary: 'secondary_effect',
};

/** Matches text that may contain any of the changed properties. */
const HINT = /Effect|\b(?:Primary|Secondary)\b/;

/** Converts all effects in entity, item and block data, including data stored as strings. */
export function convertEffects(value: DataValue, report: Reporter): DataValue {
  if (typeof value === 'string') {
    if (!HINT.test(value)) return value;
    return mapEmbeddedData(value, (nested) => convertEffects(nested, report));
  }
  if (Array.isArray(value)) return value.map((item) => convertEffects(item, report));
  if (!isObject(value)) return value;

  const properties = Object.entries(value).flatMap(([key, child]): [string, DataValue][] => {
    if (child === undefined) return [];
    if (isEffectList(key, child)) {
      return [[EFFECT_LISTS[key]!, child.map((effect) => convertEffect(effect, report))]];
    }
    if (key === 'BlockEntityTag') convertBeacon(child);
    return [[key, convertEffects(child, report)]];
  });
  replaceProperties(value, properties);
  if ('EffectId' in value) convertMooshroom(value, report);
  return value;
}

/** Beacons without an effect used numbers that do not belong to any effect. */
function convertBeacon(data: DataValue): void {
  if (!isObject(data)) return;
  const properties = Object.entries(data).flatMap(([key, value]): [string, DataValue][] => {
    const number = Object.hasOwn(BEACON_PROPERTIES, key) ? asNumber(value) : undefined;
    if (number === undefined) return value === undefined ? [] : [[key, value]];
    const id = EFFECT_IDS[number];
    return id ? [[BEACON_PROPERTIES[key]!, id]] : [];
  });
  replaceProperties(data, properties);
}

function isEffectList(key: string, value: DataValue): value is DataObject[] {
  if (!Object.hasOwn(EFFECT_LISTS, key) || !Array.isArray(value) || !value.every(isObject)) {
    return false;
  }
  // Data of other origin can also have a property called `Effects`.
  return (
    key !== 'Effects' ||
    value.every((effect) => Object.keys(EFFECT_PROPERTIES).some((property) => property in effect))
  );
}

export function convertEffect(effect: DataValue, report: Reporter): DataValue {
  if (!isObject(effect)) return effect;
  replaceProperties(
    effect,
    Object.entries(effect).map(([key, value]) => {
      const newKey = EFFECT_PROPERTIES[key] ?? key;
      if (key === 'HiddenEffect' && value !== undefined) {
        return [newKey, convertEffect(value, report)];
      }
      return [newKey, newKey === 'id' ? convertId(value, report) : value];
    }),
  );
  return effect;
}

function convertId(id: DataValue | undefined, report: Reporter): DataValue | undefined {
  const number = asNumber(id);
  if (number === undefined) return id;
  const name = EFFECT_IDS[number];
  if (!name) {
    report.unsupported(
      `There is no status effect with the number ${number}. Use an identifier such as \`minecraft:speed\`.`,
    );
  }
  return name ?? id;
}

function convertMooshroom(entity: DataObject, report: Reporter): void {
  const { EffectId, EffectDuration, ...remaining } = entity;
  const effect: DataObject = { id: convertId(EffectId, report) };
  if (EffectDuration !== undefined) effect.duration = EffectDuration;
  replaceProperties(entity, Object.entries({ ...remaining, stew_effects: [effect] }));
}

export function convertEffectsInCommand(command: Command, report: Reporter): void {
  let addressesEffects = false;
  mapDataPaths(command, (path, target) => {
    const updated = convertPath(path, target === 'entity', report);
    addressesEffects ||= /(?:^|\.)(?:active_effects|custom_potion_effects|effects)/.test(updated);
    return updated;
  });
  const isBlockCommand = /^(?:setblock|fill)$/.test(command.name) || command.args.includes('block');
  const end = command.freeTextStart;
  command.args = command.args.map((argument, index) => {
    if (index >= end) return argument;
    // `data modify entity @s ActiveEffects append value {Id:1}`
    const isEffect = addressesEffects && command.args[index - 1] === 'value';
    return mapEmbeddedData(argument, (value) => {
      if (isBlockCommand && !argument.startsWith('@')) convertBeacon(value);
      if (!isEffect) return convertEffects(value, report);
      return Array.isArray(value)
        ? value.map((effect) => convertEffect(effect, report))
        : convertEffect(value, report);
    });
  });
}

/** Text components can show effects: `{"nbt":"ActiveEffects[0].Duration","entity":"@s"}`. */
export function convertEffectTextComponent(component: DataObject, report: Reporter): void {
  if (typeof component.nbt !== 'string') return;
  if (/^\s*\{/.test(component.nbt)) return;
  component.nbt = convertPath(component.nbt, component.entity !== undefined, report);
}

/** Converts a data path such as `ActiveEffects[{Id:1}].Duration`. */
function convertPath(path: string, isEntity: boolean, report: Reporter): string {
  const beacon = path.replace(
    /^((?:.*\.)?BlockEntityTag\.)?(Primary|Secondary)$/,
    (_match, prefix: string | undefined, key: string) => {
      reportTextId(report);
      return (prefix ?? '') + BEACON_PROPERTIES[key];
    },
  );
  if (beacon !== path) return beacon;

  const match = /^((?:.*\.)?)(ActiveEffects|CustomPotionEffects|Effects)(?=[.[]|$)(.*)$/.exec(path);
  if (!match) return path;
  const [, prefix = '', list = '', rest = ''] = match;
  const isEffectItem = /(?:^|\.)tag\.$/.test(prefix);
  if (list === 'Effects' && !isEffectItem && !(isEntity && prefix === '')) return path;

  const converted = rest
    .replace(/\{.*\}/, (filter) => mapEmbeddedData(filter, (value) => convertEffect(value, report)))
    .replace(/\.([A-Za-z]+)/g, (text, key: string) => {
      if (/^(?:Id|EffectId)$/.test(key)) reportTextId(report);
      return Object.hasOwn(EFFECT_PROPERTIES, key) ? `.${EFFECT_PROPERTIES[key]}` : text;
    });
  return prefix + EFFECT_LISTS[list] + converted;
}

function reportTextId(report: Reporter): void {
  report.unsupported(
    'Status effects are now stored as identifiers such as `minecraft:speed` instead of numbers. Adapt everything that uses this value.',
  );
}
