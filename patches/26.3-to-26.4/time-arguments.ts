import { updateCommands } from '#patch-api';

const MAX_TICKS = 2_147_483_647;

const TICKS_PER_UNIT: Record<string, number> = { d: 24_000, s: 20, t: 1, '': 1 };

export const reportLongTimes = updateCommands({
  title: 'Report time arguments that are too long',
  commands: ['schedule', 'time', 'title', 'weather', 'worldborder'],
  update: ({ args, freeTextStart }, { report }) => {
    const isTooLong = args.slice(0, freeTextStart).some((argument) => {
      const [, value, unit] = /^(\d+(?:\.\d+)?)([dst]?)$/.exec(argument) ?? [];
      return value !== undefined && Number(value) * TICKS_PER_UNIT[unit ?? '']! > MAX_TICKS;
    });
    if (isTooLong) {
      report.unsupported(
        `Time arguments are now limited to ${MAX_TICKS} ticks. Use a shorter time.`,
      );
    }
  },
});
