import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for connection problems with secure chat. Datapacks are unaffected.',
  packFormat: { from: 10, to: 10 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.19.2 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/1ysuWbbu3wgDULSNlHRWqV.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
