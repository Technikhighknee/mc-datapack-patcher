import type { Command } from '#patch-api';

/** The duration was a number of seconds. Without a unit, it is now a number of ticks. */
export function convertWeatherDuration(command: Command): void {
  const [weather, duration] = command.args;
  if (!weather || !/^(?:clear|rain|thunder)$/.test(weather)) return;
  if (!duration) {
    // The default was 300 seconds and is now random.
    command.args[1] = '300s';
  } else if (/^\d+$/.test(duration)) {
    // Durations of zero are no longer allowed.
    command.args[1] = Number(duration) === 0 ? '1t' : `${duration}s`;
  }
}
