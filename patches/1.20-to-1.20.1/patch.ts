import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for crashes and Realms. Datapacks are unaffected.',
  packFormat: { from: 15, to: 15 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.20.1 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/5EljEt1lJt8HqwvurKzuvT.json',
    },
  ],
  evidence:
    'The output of the data generator in both official servers was compared: all generated vanilla data, the command tree and all registries are identical. The official patch notes list no change that affects existing datapacks.',
});
