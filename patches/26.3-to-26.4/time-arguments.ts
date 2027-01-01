import { argument, type Change } from '#patch-api';

const MAX_TICKS = 2_147_483_647;

const TICKS_PER_UNIT: Record<string, number> = { d: 24_000, s: 20, t: 1, '': 1 };

export const timeArgumentChange: Change = {
  title: 'Time arguments that are too long are no longer shortened',
  at: argument('time'),
  rewrite: (time) => {
    const [, value, unit = ''] = /^(\d+(?:\.\d+)?)([dst]?)$/.exec(time) ?? [];
    const isTooLong = value !== undefined && Number(value) * TICKS_PER_UNIT[unit]! > MAX_TICKS;
    return isTooLong ? `${MAX_TICKS}t` : time;
  },
};
