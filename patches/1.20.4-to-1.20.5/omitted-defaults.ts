import type { Usage } from '#patch-api';

/** Message for game data that a check can no longer find because the game omits defaults. */
export function reportOmittedDefault(name: string, { report }: Usage): void {
  report.unsupported(
    `The game no longer stores ${name} with its default value, so this check cannot match. Check that the value is absent instead, for example with \`unless\`.`,
  );
}
