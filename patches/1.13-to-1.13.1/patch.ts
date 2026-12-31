import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Adds dead corals and `/forceload`, and fixes bugs. Datapacks are unaffected.',
  packFormat: { from: 4, to: 4 },
  sources: [
    {
      title: 'Minecraft 1.13.1 released (Mojang)',
      url: 'https://www.minecraft.net/en-us/article/minecraft-1131-released',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: no vanilla file, block, item, block state or sound was removed. The changed command arguments (`execute in`, `worldborder` and the criterion of `advancement`) accept everything they accepted before. Corals and conduits received the state `waterlogged`, whose default keeps their previous behavior.',
});
