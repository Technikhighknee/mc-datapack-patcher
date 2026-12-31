import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Improves performance and fixes bugs. Datapacks are unaffected.',
  packFormat: { from: 5, to: 5 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.15.1 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/2p0zcFcsbzgWILiXLqiGGW.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
