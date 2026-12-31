import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for critical issues. Datapacks are unaffected.',
  packFormat: { from: [101, 1], to: [101, 1] },
  sources: [
    {
      title: 'Minecraft: Java Edition 26.1.2 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/ad0d70dfa9acf05ab9143940fbd3406cf99a1cbc17380d1ee6da07b5e8cad756.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
