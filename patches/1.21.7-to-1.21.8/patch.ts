import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for graphics problems. Datapacks are unaffected.',
  packFormat: { from: 81, to: 81 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.8 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/44b9cae974ef745331bf73f664364a57e9b955001dad66622028b36b1b8d4271.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
