import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for trader llama inventories. Datapacks are unaffected.',
  packFormat: { from: 41, to: 41 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.20.6 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/03b86d2eaf8c3db90e0f982cd90f70c6a6d0e144cfcd30a6dcb8acebaf5a1e57.json',
    },
  ],
  evidence:
    'The official server JARs of both versions were compared with the built-in data generator: all ' +
    'vanilla data files are byte-identical, and the command tree and all registries are unchanged. ' +
    'The official patch notes list no datapack changes.',
});
