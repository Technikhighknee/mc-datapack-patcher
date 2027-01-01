import {
  applyChanges,
  component,
  customOperation,
  definePatch,
  entity,
  reference,
  type,
} from '#patch-api';
import { keepPotionColor } from './area-effect-clouds.ts';
import { keepClouds } from './clouds.ts';
import { ADVANCEMENTS, SOUNDS } from './renamed-ids.ts';
import { removeJsonComments } from './strict-json.ts';

export default definePatch({
  summary:
    'Removes comments from JSON files, keeps clouds in custom dimensions, renames sounds, and converts the particle of area effect clouds.',
  packFormat: { from: 71, to: 80 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.6 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/b600edf799d7f4440fd06da853532602a5190942112916e8d5d0f6b0257c7017.json',
    },
    {
      title: 'Technical changes in 1.21.6 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.21.6',
    },
  ],
  limitations: [
    'Players now have to confirm commands of `run_command` click events that need elevated permissions. Use `/trigger` if that is not acceptable.',
    'The Locator Bar replaces the experience bar in multiplayer. Set the game rule `locatorBar` to `false` if your datapack needs the experience bar.',
    'JSON files with unquoted or single-quoted text, which the game no longer accepts, are reported instead of repaired.',
    'Overrides of vanilla loot tables and recipes do not receive the changed content, such as leather instead of saddles in chests.',
  ],
  operations: [
    customOperation('Remove comments from JSON files', removeJsonComments),

    applyChanges([
      {
        title: 'Dimension types with overworld effects need `cloud_height` to show clouds',
        at: type('DimensionType'),
        update: keepClouds,
        mentions: ['ultrawarm'],
      },
      {
        title: 'Area effect clouds store their particle in `custom_particle`',
        at: entity('area_effect_cloud'),
        update: keepPotionColor,
        mentions: ['Particle'],
        rename: { Particle: 'custom_particle' },
        noteForPaths:
          'The field `Particle` of area effect clouds was renamed to `custom_particle`. It only exists if the particle was set explicitly, and its color now replaces the potion color. Check this command.',
      },
      {
        title: 'Some sounds were renamed or removed',
        at: reference('sound_event'),
        rename: SOUNDS,
        removed: {
          'entity.puffer_fish.ambient':
            'The sound event `entity.puffer_fish.ambient` was removed. It was silent, so you can remove this reference.',
        },
      },
      {
        title: 'The block tag for the sounds of desert sand was renamed',
        at: reference('tags/block'),
        rename: {
          plays_ambient_desert_block_sounds: 'triggers_ambient_desert_sand_block_sounds',
        },
      },
      {
        title: 'Recipe advancements for dyed beds and carpets moved to `decorations`',
        at: reference('advancement'),
        rename: ADVANCEMENTS,
      },
      {
        title: 'The `painting/variant` component only accepts the id of a painting',
        at: component('painting/variant'),
        mentions: ['painting/variant'],
        update: (_painting, { report }) => {
          report.unsupported(
            'The `painting/variant` component no longer accepts an inline painting. Move it to a file in `data/<namespace>/painting_variant/` and use its id here.',
          );
        },
      },
    ]),
  ],
});
