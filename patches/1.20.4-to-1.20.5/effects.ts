import {
  asNumber,
  type DataObject,
  type DataValue,
  Literal,
  type Usage,
  withNamespace,
} from '#patch-api';
import { fullId } from './identifiers.ts';
import { reportOmittedDefault } from './omitted-defaults.ts';
import { toInteger } from './snbt.ts';

const EFFECT_DEFAULTS: Record<string, number> = {
  amplifier: 0,
  duration: 0,
  ambient: 0,
  show_particles: 1,
};

/** The format of effects did not change, but the game omits defaults. */
export function convertEffect(effect: DataObject, usage: Usage): void {
  if (usage.isPattern) removeDefaults(effect, usage);
  else if (effect.amplifier !== undefined) {
    const level = readAsByte(effect.amplifier);
    if (level >= 0) return;
    effect.amplifier = 0;
    usage.report.info(
      `Minecraft 1.20.4 read the effect level ${level} in data as 0, and now it would be very strong. It is 0 now, so nothing changes.`,
    );
  }
}

/** Both versions only keep the last 8 bits of numbers. They ignore invalid ones such as `200b`. */
function readAsByte(value: DataValue): number {
  const number = asNumber(value) ?? 0;
  const isInvalid = value instanceof Literal && /b$/i.test(value.text) && Math.abs(number) > 128;
  return isInvalid ? 0 : (Math.trunc(number) << 24) >> 24;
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
