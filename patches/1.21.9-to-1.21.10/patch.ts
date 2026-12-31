import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for gameplay bugs. Datapacks are unaffected.',
  packFormat: { from: [88, 0], to: [88, 0] },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.10 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/86d456b70b6e6393f9cf7efcb47cc3bdf9cba8ecb4f0faa34a832c9a641d233b.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
