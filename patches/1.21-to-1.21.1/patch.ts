import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for server exploits. Datapacks are unaffected.',
  packFormat: { from: 48, to: 48 },
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.1 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/adee3b06fc6a1cb389db0b991f6105fa263395d9a8c6e4b6fc0719774d57a9bc.json',
    },
  ],
  evidence:
    'The official server JARs of both versions were compared with the built-in data generator: all ' +
    'vanilla data files are byte-identical, and the command tree and all registries are unchanged. ' +
    'The official patch notes list no datapack changes.',
});
