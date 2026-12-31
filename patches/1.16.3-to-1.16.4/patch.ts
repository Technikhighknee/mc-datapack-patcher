import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'Adds the social interactions screen. Datapacks are unaffected.',
  packFormat: { from: 6, to: 6 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.16.4 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/59yabSUI0o7QI7IYyS4LXS.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
