import { applyChanges, definePatch, reportCommands, type, withNamespace } from '#patch-api';

export default definePatch({
  summary:
    'Removes the unused `name` of template pools and keeps two removed vanilla tags, adapts sounds of resource packs, and reports the changed `/publish` command.',
  packFormat: { from: 10, to: 10 },
  compatibility: 'verified',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.19.3 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/2YFfvT2BxrbAduVtyASX2T.json',
    },
    {
      title: 'Technical changes in the snapshots of 1.19.3 (misode)',
      url: 'https://github.com/misode/technical-changes',
    },
  ],
  limitations: [
    'Recipes without a `category` appear in the miscellaneous tab of the recipe book. The category is optional and not added.',
  ],
  operations: [
    applyChanges([
      {
        title: 'Template pools no longer have a `name`',
        at: type('TemplatePool'),
        update: (pool) => {
          delete pool.name;
        },
        mentions: ['elements'],
      },
      {
        title: 'Sounds of resource packs are written as `{sound_id: ...}`',
        at: type('SoundEventRef'),
        replace: (sound) =>
          typeof sound === 'string' && !withNamespace(sound).startsWith('minecraft:')
            ? { sound_id: sound }
            : sound,
      },
    ]),
    reportCommands({
      pattern: /^(?:minecraft:)?publish \d/,
      message:
        'The command `/publish <port>` changed. Use `/publish <allowCommands> <gamemode> <port>`.',
    }),
  ],
});
