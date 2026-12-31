import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for security and network problems. Datapacks are unaffected.',
  packFormat: { from: 8, to: 8 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.18.1 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/6VxaooYESSTTpTawcX4TOA.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: the command tree and all registries are identical. The only vanilla file that differs is one loot table with the same entries in another order, and the world generation settings have equal values. The official patch notes list no change that affects existing datapacks.',
});
