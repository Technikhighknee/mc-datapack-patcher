import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for server stability. Datapacks are unaffected.',
  packFormat: { from: 6, to: 6 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.16.5 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/7gP6YchjTXhNfLoaX59uQc.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
