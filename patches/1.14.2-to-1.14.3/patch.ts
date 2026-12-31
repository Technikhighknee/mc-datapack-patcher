import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Fixes bugs and adds a game rule for raids. Datapacks are unaffected.',
  packFormat: { from: 4, to: 4 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.14.3 version information (Mojang)',
      url: 'https://piston-meta.mojang.com/v1/packages/e21618620e02be5a14543d1d17ffdba941d09aa8/1.14.3.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: the command tree only gained the game rule `disableRaids`. The vanilla data only gained a recipe for repairing items, and one advancement no longer requires the saturation effect. The only removed registry entry is an internal memory type of villagers.',
});
