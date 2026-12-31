import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for chat reports. Datapacks are unaffected.',
  packFormat: { from: [101, 1], to: [101, 1] },
  sources: [
    {
      title: 'Minecraft: Java Edition 26.1.1 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/964770558c548d803d3bf2a8ab280c1d268fbc6dacda4a6c157cb6ea67ef45dd.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
