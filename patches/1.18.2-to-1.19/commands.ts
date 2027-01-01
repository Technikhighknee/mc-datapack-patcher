import { type Operation, updateCommands } from '#patch-api';

export const commandChanges: Operation[] = [
  updateCommands({
    title: 'Convert `/locate` and `/locatebiome` to `/locate structure` and `/locate biome`',
    commands: ['locate', 'locatebiome'],
    update: (command) => {
      command.args.unshift(command.name.endsWith('locatebiome') ? 'biome' : 'structure');
      command.name = command.name.replace('locatebiome', 'locate');
    },
  }),
  updateCommands({
    title: 'Convert `/placefeature` to `/place feature`',
    commands: 'placefeature',
    update: (command) => {
      command.name = command.name.replace('placefeature', 'place');
      command.args.unshift('feature');
    },
  }),
  updateCommands({
    title: 'Remove the origin of the particle `vibration`',
    commands: 'particle',
    update: ({ args }, { report }) => {
      if (!/^(?:minecraft:)?vibration$/.test(args[0] ?? '')) return;
      // `vibration <origin> <destination> <ticks>` starts at the position of the particle now.
      const origin = args.splice(1, 3);
      const position = args.slice(5, 8);
      if (origin.join(' ') === position.join(' ')) return;
      report.warning(
        `The particle \`vibration\` now starts at the position of the particle instead of \`${origin.join(' ')}\`. Check the position after the arrival time.`,
      );
    },
  }),
];
