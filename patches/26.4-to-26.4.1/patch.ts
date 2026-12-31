import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for crashes, Realms and rain. Datapacks are unaffected.',
  packFormat: { from: [129, 0], to: [129, 0] },
  sources: [
    {
      title: 'Minecraft: Java Edition 26.4.1 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/26-4-1.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
