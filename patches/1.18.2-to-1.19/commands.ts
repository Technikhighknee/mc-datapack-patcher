import type { Command, Reporter } from '#patch-api';

/** `/locate <structure>` moved to `/locate structure`, `/locatebiome` to `/locate biome`. */
export function convertLocate(command: Command): void {
  if (command.name.endsWith('locatebiome')) {
    command.name = command.name.replace('locatebiome', 'locate');
    command.args.unshift('biome');
  } else {
    command.args.unshift('structure');
  }
}

export function convertPlaceFeature(command: Command): void {
  command.name = command.name.replace('placefeature', 'place');
  command.args.unshift('feature');
}

/** `vibration <origin> <destination> <ticks>` lost its origin, which is now the particle position. */
export function convertVibrationParticle(command: Command, report: Reporter): void {
  if (!/^(?:minecraft:)?vibration$/.test(command.args[0] ?? '')) return;
  const origin = command.args.splice(1, 3);
  const position = command.args.slice(5, 8);
  if (origin.join(' ') !== position.join(' ')) {
    report.warning(
      `The particle \`vibration\` now starts at the position of the particle instead of \`${origin.join(' ')}\`. Check the position after the arrival time.`,
    );
  }
}
