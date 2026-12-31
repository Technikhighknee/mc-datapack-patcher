import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Fixes performance and world upgrade issues. Datapacks are unaffected.',
  packFormat: { from: 4, to: 4 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.13.2 patch notes (Mojang)',
      url: 'https://www.minecraft.net/en-us/article/minecraft-java-edition-1132',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
