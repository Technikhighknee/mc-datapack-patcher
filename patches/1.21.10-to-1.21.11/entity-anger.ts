import { type Change, type } from '#patch-api';

const ANGER_TIME_ADVICE =
  'The entity field `AngerTime` was removed. Use `anger_end_time`, which holds the game time at which the anger ends and is -1 for calm mobs.';

export const ENTITY_ANGER: Change[] = [
  {
    title: 'Mobs store the target of their anger in `angry_at`',
    at: type('NeutralMob'),
    rename: { AngryAt: 'angry_at' },
  },
  {
    title: 'Mobs store when their anger ends instead of how long it lasts',
    at: type('NeutralMob'),
    replaced: { AngerTime: ANGER_TIME_ADVICE },
    mentions: ['AngerTime'],
    update: (mob, { report, command }) => {
      // `/summon` still understands the old field, but existing entities no longer have it.
      if (mob.AngerTime !== undefined && command !== 'summon') {
        report.unsupported(ANGER_TIME_ADVICE);
      }
    },
  },
];
