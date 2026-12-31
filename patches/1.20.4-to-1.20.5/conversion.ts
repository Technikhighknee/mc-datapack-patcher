import type { Reporter } from '#patch-api';

export interface Conversion {
  report: Reporter;
  /**
   * Data that is compared with the data of the game, for example in `nbt=`, instead of data that
   * the game reads. It must have exactly the format in which the game writes it.
   */
  isFilter?: boolean;
  /**
   * Data whose structure the author of the datapack chose, such as custom data and command
   * storages. Only item stacks and text components in it are certain to belong to the game.
   */
  isCustom?: boolean;
}

/** For conversions whose result is only used if it is complete. */
export const SILENT_REPORTER: Reporter = {
  info() {},
  warning() {},
  unsupported() {},
  error() {},
};

/** Runs a conversion and returns undefined if it reported something as unsupported. */
export function convertCompletely<T>(
  report: Reporter,
  convert: (report: Reporter) => T,
): T | undefined {
  let isComplete = true;
  const converted = convert({
    info: (message) => report.info(message),
    warning: (message) => report.warning(message),
    error: (message) => report.error(message),
    unsupported: (message) => {
      isComplete = false;
      report.unsupported(message);
    },
  });
  return isComplete ? converted : undefined;
}

/** Message for game data that a filter can no longer find because the game omits defaults. */
export function reportOmittedDefault(name: string, { report }: Conversion): void {
  report.unsupported(
    `The game no longer stores ${name} with its default value, so this check cannot match. Check that the value is absent instead, for example with \`unless\`.`,
  );
}
