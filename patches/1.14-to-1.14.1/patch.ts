import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Fixes bugs of the previous version. Datapacks are unaffected.',
  packFormat: { from: 4, to: 4 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.14.1 patch notes (Mojang)',
      url: 'https://www.minecraft.net/en-us/article/minecraft-java-edition-1-14-1',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: the command tree and the registry entries are unchanged, and the only vanilla files that differ are two advancements and one loot table with the same entries in another order. The official patch notes list no change that affects existing datapacks.',
});
