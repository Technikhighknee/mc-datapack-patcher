import { asNumber, type DataObject, type DataValue, isObject, withNamespace } from '#patch-api';
import { type Conversion, reportOmittedDefault } from './conversion.ts';
import { fullId } from './identifiers.ts';
import { toInteger } from './snbt.ts';

export const STRONG_EFFECT_MESSAGE =
  'Effect levels above 127 no longer count as negative. Use an attribute instead, for example `generic.jump_strength` to prevent jumping, and check this effect.';

const EFFECT_DEFAULTS: Record<string, number> = {
  amplifier: 0,
  duration: 0,
  ambient: 0,
  show_particles: 1,
};

/** Converts a list of effect instances, whose format is the same except for omitted defaults. */
export function convertEffects(effects: DataValue, conversion: Conversion): DataValue {
  if (!Array.isArray(effects)) return effects;
  for (const effect of effects) {
    if (!isObject(effect)) continue;
    if (conversion.isFilter) removeDefaults(effect, conversion);
    else if ((asNumber(effect.amplifier) ?? 0) < 0) {
      conversion.report.unsupported(STRONG_EFFECT_MESSAGE);
    }
  }
  return effects;
}

function removeDefaults(effect: DataObject, conversion: Conversion): void {
  for (const [property, standard] of Object.entries(EFFECT_DEFAULTS)) {
    const value = effect[property];
    const number = typeof value === 'boolean' ? Number(value) : asNumber(value);
    if (number !== standard) continue;
    delete effect[property];
    conversion.report.warning(
      `The game no longer stores the default \`${property}\` of effects, so this check now matches every \`${property}\`. Check effects with an entity predicate if the difference matters.`,
    );
  }
}

/** Converts `Potion`, a color and custom effects into the `potion_contents` format. */
export function convertPotionContents(
  { potion, color, effects }: Partial<Record<'potion' | 'color' | 'effects', DataValue>>,
  conversion: Conversion,
): DataObject {
  const contents: DataObject = {};
  if (typeof potion !== 'string') {
    if (potion !== undefined) contents.potion = potion;
  } else if (withNamespace(potion) !== 'minecraft:empty') {
    contents.potion = fullId(potion);
  } else if (conversion.isFilter) {
    reportOmittedDefault('the potion `minecraft:empty`', conversion);
  }
  if (color !== undefined) contents.custom_color = toInteger(color);
  if (effects !== undefined) contents.custom_effects = convertEffects(effects, conversion);
  return contents;
}
