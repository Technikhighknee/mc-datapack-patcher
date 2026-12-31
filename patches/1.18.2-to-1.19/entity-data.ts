import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  mapEmbeddedData,
  type Reporter,
  renameKey,
  visitObjects,
} from '#patch-api';

/** The numeric `CatType` of a cat is its position in this list. */
const CAT_VARIANTS = [
  'tabby',
  'black',
  'red',
  'siamese',
  'british_shorthair',
  'calico',
  'persian',
  'ragdoll',
  'white',
  'jellie',
  'all_black',
];

const EFFECT_LISTS = ['ActiveEffects', 'CustomPotionEffects', 'Effects'];

/** Suspicious stews and brown mooshrooms use the second name. */
const EFFECT_ID_KEYS = ['Id', 'EffectId'];

/** Converts the data of cats, paintings and status effects at any depth. */
export function convertEntityData(value: DataValue, report: Reporter): DataValue {
  return visitObjects(value, (object) => {
    convertCat(object, report);
    if (object.Motive !== undefined) {
      renameKey(object, 'Motive', 'variant');
      renameKey(object, 'Facing', 'facing');
    }
    for (const list of EFFECT_LISTS) {
      const effects = object[list];
      if (!Array.isArray(effects)) continue;
      for (const effect of effects) if (isObject(effect)) convertEffect(effect);
    }
    if (object.EffectDuration !== undefined) convertEffect(object);
  });
}

/** Converts data that is written as text inside a JSON file, e.g. in `nbt` or `set_nbt`. */
export function convertEncodedData(object: DataObject, report: Reporter): void {
  for (const property of ['nbt', 'tag']) {
    const text = object[property];
    if (typeof text === 'string' && text.startsWith('{')) {
      object[property] = mapEmbeddedData(text, (value) => convertEntityData(value, report));
    }
  }
}

function convertCat(object: DataObject, report: Reporter): void {
  if (object.CatType === undefined) return;
  const variant = CAT_VARIANTS[asNumber(object.CatType) ?? -1];
  if (variant) {
    object.CatType = `minecraft:${variant}`;
    renameKey(object, 'CatType', 'variant');
  } else {
    report.unsupported(
      '`CatType` was replaced by `variant` with a name such as "minecraft:tabby". Replace this value manually.',
    );
  }
}

/** Converts effects that are selected in an NBT path such as `ActiveEffects[{Id:1b}].Duration`. */
export function convertEffectPath(path: string): string {
  const match = /^(.*\b(?:ActiveEffects|CustomPotionEffects|Effects)\[)(\{[^[\]]*\})(\].*)$/.exec(
    path,
  );
  if (!match) return path;
  const effect = mapEmbeddedData(match[2]!, (value) => {
    if (isObject(value)) convertEffect(value);
    return value;
  });
  return match[1]! + effect + match[3]!;
}

/** Effect ids are integers instead of bytes. Data that is compared must have the right type. */
function convertEffect(effect: DataObject): void {
  for (const key of EFFECT_ID_KEYS) {
    const id = effect[key];
    if (id instanceof Literal && /^-?\d+b$/i.test(id.text)) {
      // Bytes are signed, so ids above 127 were stored as negative numbers.
      effect[key] = asNumber(id)! & 0xff;
    }
  }
  if (isObject(effect.HiddenEffect)) convertEffect(effect.HiddenEffect);
}
