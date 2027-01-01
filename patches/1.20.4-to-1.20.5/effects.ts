import { asNumber, type DataObject, type DataValue, type Usage, withNamespace } from '#patch-api';
import { fullId } from './identifiers.ts';
import { reportOmittedDefault } from './omitted-defaults.ts';
import { toInteger } from './snbt.ts';

export const STRONG_EFFECT_MESSAGE =
  'Effect levels above 127 no longer count as negative. Use an attribute instead, for example `generic.jump_strength` to prevent jumping, and check this effect.';

const EFFECT_DEFAULTS: Record<string, number> = {
  amplifier: 0,
  duration: 0,
  ambient: 0,
  show_particles: 1,
};

/** The format of effects did not change, but the game omits defaults. */
export function convertEffect(effect: DataObject, usage: Usage): void {
  if (usage.isPattern) removeDefaults(effect, usage);
  else if ((asNumber(effect.amplifier) ?? 0) < 0) usage.report.unsupported(STRONG_EFFECT_MESSAGE);
}

function removeDefaults(effect: DataObject, usage: Usage): void {
  for (const [property, standard] of Object.entries(EFFECT_DEFAULTS)) {
    const value = effect[property];
    const number = typeof value === 'boolean' ? Number(value) : asNumber(value);
    if (number !== standard) continue;
    delete effect[property];
    usage.report.warning(
      `The game no longer stores the default \`${property}\` of effects, so this check now matches every \`${property}\`. Check effects with an entity predicate if the difference matters.`,
    );
  }
}

/** Converts `Potion`, a color and custom effects into the `potion_contents` format. */
export function convertPotionContents(
  { potion, color, effects }: Partial<Record<'potion' | 'color' | 'effects', DataValue>>,
  usage: Usage,
): DataObject {
  const contents: DataObject = {};
  if (typeof potion !== 'string') {
    if (potion !== undefined) contents.potion = potion;
  } else if (withNamespace(potion) !== 'minecraft:empty') {
    contents.potion = fullId(potion);
  } else if (usage.isPattern) {
    reportOmittedDefault('the potion `minecraft:empty`', usage);
  }
  if (color !== undefined) contents.custom_color = toInteger(color);
  if (effects !== undefined) contents.custom_effects = effects;
  return contents;
}
