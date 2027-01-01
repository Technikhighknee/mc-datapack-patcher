import {
  asNumber,
  type Change,
  type DataObject,
  entity,
  replaceProperties,
  type,
  type ValueChange,
} from '#patch-api';
import { EFFECT_IDS } from './effect-ids.ts';

const ADVICE =
  'Status effects are now stored as identifiers such as `minecraft:speed` instead of numbers. Adapt everything that uses this value.';

const EFFECT_ID: ValueChange = {
  convert(value, { report }) {
    const number = asNumber(value);
    const id = number === undefined ? undefined : EFFECT_IDS[number];
    if (number !== undefined && !id) {
      report.unsupported(
        `There is no status effect with the number ${number}. Use an identifier such as \`minecraft:speed\`.`,
      );
    }
    return id ?? value;
  },
  advice: ADVICE,
};

/** Beacons without an effect store a number that does not belong to any effect. */
const BEACON_EFFECT: ValueChange = {
  convert: (value) => EFFECT_IDS[asNumber(value) ?? 0],
  advice: ADVICE,
};

export const EFFECT_CHANGES: Change[] = [
  {
    title: 'Status effects are stored with identifiers and lowercase names',
    at: type('MobEffectInstance'),
    values: { Id: EFFECT_ID },
    rename: {
      Id: 'id',
      Ambient: 'ambient',
      Amplifier: 'amplifier',
      Duration: 'duration',
      ShowParticles: 'show_particles',
      ShowIcon: 'show_icon',
      HiddenEffect: 'hidden_effect',
      FactorCalculationData: 'factor_calculation_data',
    },
  },
  {
    title: 'Mobs store their status effects in `active_effects`',
    at: type('LivingEntity'),
    rename: { ActiveEffects: 'active_effects' },
  },
  {
    title: 'Potions and arrows store their status effects in `custom_potion_effects`',
    at: [type('EffectItem'), type('Arrow')],
    rename: { CustomPotionEffects: 'custom_potion_effects' },
  },
  {
    title: 'Area effect clouds store their status effects in `effects`',
    at: entity('area_effect_cloud'),
    rename: { Effects: 'effects' },
  },
  {
    title: 'Suspicious stews store their status effects in `effects`',
    at: type('SuspiciousStew'),
    rename: { Effects: 'effects' },
  },
  {
    title: 'The effects of suspicious stews use the same format as other status effects',
    at: type('Effect'),
    values: { EffectId: EFFECT_ID },
    rename: { EffectId: 'id', EffectDuration: 'duration' },
  },
  {
    title: 'Mooshrooms store the effects of their stew in the list `stew_effects`',
    at: entity('mooshroom'),
    update: replaceStewEffect,
    mentions: ['EffectId'],
    replaced: {
      EffectId: `Use \`stew_effects[0].id\` instead of \`EffectId\`. ${ADVICE}`,
      EffectDuration: 'Use `stew_effects[0].duration` instead of `EffectDuration`.',
    },
  },
  {
    title: 'Beacons store their effects as identifiers in `primary_effect` and `secondary_effect`',
    at: type('Beacon'),
    values: { Primary: BEACON_EFFECT, Secondary: BEACON_EFFECT },
    rename: { Primary: 'primary_effect', Secondary: 'secondary_effect' },
  },
];

function replaceStewEffect(mooshroom: DataObject, usage: Parameters<ValueChange['convert']>[1]) {
  const { EffectId, EffectDuration, ...remaining } = mooshroom;
  if (EffectId === undefined) return;
  const effect: DataObject = { id: EFFECT_ID.convert(EffectId, usage) };
  if (EffectDuration !== undefined) effect.duration = EffectDuration;
  replaceProperties(mooshroom, Object.entries({ ...remaining, stew_effects: [effect] }));
}
