import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Fixes bugs of the previous version. Datapacks are unaffected.',
  packFormat: { from: 4, to: 4 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.14.2 patch notes (Mojang)',
      url: 'https://www.minecraft.net/en-us/article/minecraft-java-edition-1-14-2',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: the command tree and all registries are identical, and the only difference in the vanilla data are two sandstone slabs that were added to the `slabs` tags. The official patch notes list no change that affects existing datapacks.',
});
