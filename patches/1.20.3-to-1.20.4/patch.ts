import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for decorated pots. Datapacks are unaffected.',
  packFormat: { from: 26, to: 26 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.20.4 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/5D9o8j8BYw2gxrNkV3u94m.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
