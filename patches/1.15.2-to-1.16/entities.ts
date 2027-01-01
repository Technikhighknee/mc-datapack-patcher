import { asNumber, type Change, entity, type } from '#patch-api';

/** An angry wolf stayed angry until something calmed it, and the time has no larger value. */
const FOREVER = 2_147_483_647;

export const entityChanges: Change[] = [
  {
    title: 'Bees and zombified piglins store their anger in `AngerTime`',
    at: [type('Bee'), type('ZombiePigman')],
    rename: { Anger: 'AngerTime' },
    // Data conditions compare the kind of number as well. It was a short for zombie pigmen.
    values: { Anger: { convert: (time) => asNumber(time) ?? time } },
  },
  {
    title: 'Wolves store how long they are angry instead of whether they are',
    at: type('Wolf'),
    rename: { Angry: 'AngerTime' },
    values: {
      Angry: {
        convert: (value, { isPattern, report }) => {
          const isAngry = String(value) === 'true' || (asNumber(value) ?? 0) !== 0;
          if (isAngry && isPattern) {
            report.unsupported(
              'Wolves store the time that they stay angry in `AngerTime` instead of `Angry`. Select angry wolves with `nbt=!{AngerTime:0}`.',
            );
            return value;
          }
          return isAngry ? FOREVER : 0;
        },
        advice:
          '`Angry` is `AngerTime` now, the time in ticks that the wolf stays angry. Compare it with 0 instead of 1.',
      },
    },
  },
  {
    title: 'Thrown potions store their item in `Item`',
    at: entity('potion'),
    rename: { Potion: 'Item' },
  },
  {
    title: 'Fireballs store their motion only in `Motion`',
    at: type('DespawnableProjectileBase'),
    update: (fireball) => {
      const { direction } = fireball;
      if (direction === undefined) return;
      // The direction was read last.
      fireball.Motion = direction;
      delete fireball.direction;
    },
    mentions: ['direction'],
  },
];
