import { type Change, type DataValue, isObject, isSameId, type } from '#patch-api';

const EMPTY_SOUND = 'minecraft:intentionally_empty';

/** Objects whose sounds became optional, so that silence needs no sound event. */
const WITH_OPTIONAL_SOUNDS = [
  'Consumable',
  'Equippable',
  'CatSounds',
  'ChickenSounds',
  'CowSounds',
  'ExplodeEntityEffect',
  'PigSounds',
  'SoundSettings',
  'WolfSounds',
];

export const soundChanges: Change[] = [
  {
    title: 'The component `consumable` no longer has a sound by default',
    at: type('Consumable'),
    update: (consumable, { isPartial }) => {
      if (!isPartial) consumable.sound ??= 'minecraft:entity.generic.eat';
    },
  },
  {
    title: 'The component `equippable` no longer has sounds by default',
    at: type('Equippable'),
    update: (equippable, { isPartial }) => {
      if (isPartial) return;
      equippable.equip_sound ??= 'minecraft:item.armor.equip_generic';
      if (equippable.can_be_sheared) equippable.shearing_sound ??= 'minecraft:item.shears.snip';
    },
  },
  {
    // The identifier still works in this form, although no sound event has it.
    title: 'The sound event `intentionally_empty` was removed',
    at: type('SoundEventRef'),
    replace: (sound) => (isEmptySound(sound) ? { sound_id: EMPTY_SOUND } : sound),
    mentions: ['intentionally_empty'],
  },
  {
    title: 'Silence needs no sound event where sounds are optional',
    at: WITH_OPTIONAL_SOUNDS.map(type),
    update: (owner) => {
      for (const [key, value] of Object.entries(owner)) {
        if (isEmptySound(isObject(value) ? value.sound_id : value)) delete owner[key];
      }
    },
    mentions: ['intentionally_empty'],
  },
];

function isEmptySound(value: DataValue | undefined): boolean {
  return typeof value === 'string' && isSameId(value, EMPTY_SOUND);
}
