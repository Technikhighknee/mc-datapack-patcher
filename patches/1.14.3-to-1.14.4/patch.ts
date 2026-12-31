import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Fixes bugs and adds a debug command. Datapacks are unaffected.',
  packFormat: { from: 4, to: 4 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.14.4 patch notes (Mojang)',
      url: 'https://www.minecraft.net/en-us/article/minecraft-java-1-14-4-released',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: the registry entries are unchanged and the command tree only gained `debug report`. The vanilla data only differs in the effects of a suspicious stew and the order of entries in two advancements. The official patch notes list no change that affects existing datapacks.',
});
