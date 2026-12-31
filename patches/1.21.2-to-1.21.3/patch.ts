import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for Realms and salmon sizes. Datapacks are unaffected.',
  packFormat: { from: 57, to: 57 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.3 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/0cdf5fc150d4fd22b8cb83eaa651b3660032d29de2edb78288055b036e50cc0f.json',
    },
  ],
  evidence:
    'The official server JARs of both versions were compared with the built-in data generator: all ' +
    'vanilla data files are byte-identical, and the command tree and all registries are unchanged. ' +
    'The official patch notes list no datapack changes.',
});
