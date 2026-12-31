import {
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Operation,
  reportObjects,
  updateItemComponent,
  updateObjects,
} from '#patch-api';

const EMPTY_SOUND = 'intentionally_empty';

/** Registries whose sounds became optional, so that silence needs no sound event. */
const REGISTRIES_WITH_OPTIONAL_SOUNDS = [
  'cat_sound_variant',
  'chicken_sound_variant',
  'cow_sound_variant',
  'pig_sound_variant',
  'sulfur_cube_archetype',
  'wolf_sound_variant',
];

export const convertSounds: Operation[] = [
  updateItemComponent({
    title: 'Set the sound that `consumable` no longer has by default',
    component: 'consumable',
    update: (components) => {
      const consumable = components.get('consumable');
      if (!isObject(consumable)) return;
      components.set(
        'consumable',
        withDefaultSounds(consumable, { sound: 'minecraft:entity.generic.eat' }),
      );
    },
  }),
  updateItemComponent({
    title: 'Set the sounds that `equippable` no longer has by default',
    component: 'equippable',
    update: (components) => {
      const equippable = components.get('equippable');
      if (!isObject(equippable)) return;
      components.set(
        'equippable',
        withDefaultSounds(equippable, {
          equip_sound: 'minecraft:item.armor.equip_generic',
          ...(equippable.can_be_sheared && { shearing_sound: 'minecraft:item.shears.snip' }),
        }),
      );
    },
  }),
  updateObjects({
    title: 'Remove the sound event `intentionally_empty` where sounds are optional now',
    in: REGISTRIES_WITH_OPTIONAL_SOUNDS,
    update: removeEmptySounds,
  }),
  updateObjects({
    title: 'Remove the sound event `intentionally_empty` from explosions of enchantments',
    in: 'enchantment',
    update: (effect) => {
      if (isSameId(effect.type, 'explode')) removeEmptySounds(effect);
    },
  }),
  reportObjects({
    in: undefined,
    where: (object) =>
      Object.entries(object).some(
        ([key, value]) => key !== 'sound_id' && key !== 'id' && isEmptySound(value),
      ),
    message:
      'The sound event `intentionally_empty` was removed, and a sound is required here. Use the sound `{"sound_id": "<your namespace>:empty"}` or another sound instead.',
  }),
];

function withDefaultSounds(component: DataObject, defaults: Record<string, string>): DataObject {
  const result = { ...defaults, ...component };
  removeEmptySounds(result);
  return result;
}

function removeEmptySounds(object: DataObject): void {
  for (const [key, value] of Object.entries(object)) {
    if (isEmptySound(value)) delete object[key];
  }
}

function isEmptySound(value: DataValue | undefined): boolean {
  return typeof value === 'string' && isSameId(value, EMPTY_SOUND);
}
