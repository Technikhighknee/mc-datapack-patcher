import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Rebalances features of the previous version and fixes bugs. Datapacks are unaffected.',
  packFormat: { from: 7, to: 7 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.17.1 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/5t1gajJmtQf1m5skWZEUR4.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: the command tree and all registries are identical. No property was added to or removed from the vanilla data and the biome reports. Only values were balanced, such as the drop rate of copper ingots. The official patch notes list no change that affects existing datapacks.',
});
