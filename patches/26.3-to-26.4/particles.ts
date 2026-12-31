import {
  type DataObject,
  isSameId,
  type Operation,
  updateCommandData,
  updateCommands,
  updateObjects,
} from '#patch-api';

/** The command arguments and properties that replace these particles in the vanilla code. */
export const convertParticles: Operation[] = [
  updateObjects({
    title: 'Replace the particle `item_snowball` and add the radius of `current_down`',
    in: undefined,
    update: convertParticle,
  }),
  updateCommandData({
    title: 'Replace these particles in entity data',
    update: convertParticle,
  }),
  updateCommands({
    title: 'Replace these particles in `/particle`',
    commands: ['particle'],
    update: ({ args }) => {
      if (isSameId(args[0], 'item_snowball')) args[0] = 'minecraft:item{item:"minecraft:snowball"}';
      if (isSameId(args[0], 'current_down')) args[0] = 'minecraft:current_down{radius:0.5}';
    },
  }),
];

function convertParticle(particle: DataObject): void {
  if (isSameId(particle.type, 'item_snowball')) {
    particle.type = 'minecraft:item';
    particle.item = 'minecraft:snowball';
  } else if (isSameId(particle.type, 'current_down')) {
    particle.radius ??= 0.5;
  }
}
