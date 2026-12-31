import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Fixes bugs and adds two game rules. Datapacks are unaffected.',
  packFormat: { from: 5, to: 5 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.15.2 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/42Tk7WXrupo1uFdgZW0bLg.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all vanilla data and registries are identical, and the command tree only gained the game rules `doPatrolSpawning` and `doTraderSpawning`. The official patch notes list no change that affects existing datapacks.',
});
