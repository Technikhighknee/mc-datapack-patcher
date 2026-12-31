import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Adds a music disc and a painting. Existing datapack content is unaffected.',
  packFormat: { from: 80, to: 81 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.7 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/583a2367bccdb49e9877e37c70183e898371107f550834a560d5ebeb1bff6986.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: the command tree is identical and no registry entry was removed. The vanilla data only gained a music disc and a painting, including their entries in one loot table and one tag. The official patch notes list no change that affects existing datapacks.',
});
