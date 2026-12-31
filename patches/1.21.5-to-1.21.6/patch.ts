import {
  customOperation,
  definePatch,
  isObject,
  isSameId,
  mapEmbeddedData,
  moveResources,
  renameIdentifiers,
  reportCommands,
  reportObjects,
  updateCommands,
  updateItemComponent,
  updateJson,
  updateObjects,
} from '#patch-api';
import {
  convertCloudCommand,
  convertCloudPattern,
  convertNestedCloud,
} from './area-effect-clouds.ts';
import { keepClouds, keepCloudsOfDimension } from './clouds.ts';
import {
  ADVANCEMENTS,
  renameTagInCommand,
  renameTagInData,
  SAND_SOUND_TAG,
  SOUND_PROPERTIES,
  SOUNDS,
} from './renamed-ids.ts';
import { removeJsonComments } from './strict-json.ts';

const REMOVED_SOUND = 'entity.puffer_fish.ambient';
const REMOVED_SOUND_MESSAGE = `The sound event \`${REMOVED_SOUND}\` was removed. It was silent, so you can remove this reference.`;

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

    updateJson({
      title: 'Add `cloud_height` to dimension types with overworld effects',
      in: 'dimension_type',
      update: keepClouds,
    }),
    updateObjects({
      title: 'Add `cloud_height` to dimension types inside of dimensions',
      in: ['dimension', 'worldgen/world_preset'],
      update: keepCloudsOfDimension,
    }),

    renameIdentifiers({
      registry: 'sound event',
      ids: SOUNDS,
      properties: SOUND_PROPERTIES,
      commandArguments: { playsound: 0, stopsound: 2 },
    }),
    reportCommands({
      pattern: /(?<![a-z0-9_./-])entity\.puffer_fish\.ambient(?![a-z0-9_./-])/,
      message: REMOVED_SOUND_MESSAGE,
    }),
    reportObjects({
      in: undefined,
      where: (object) => SOUND_PROPERTIES.some((name) => isSameId(object[name], REMOVED_SOUND)),
      message: REMOVED_SOUND_MESSAGE,
    }),

    moveResources('tags/block', {
      [`minecraft:${SAND_SOUND_TAG.from}`]: `minecraft:${SAND_SOUND_TAG.to}`,
    }),
    updateJson({
      title: `Rename the block tag \`${SAND_SOUND_TAG.from}\` to \`${SAND_SOUND_TAG.to}\``,
      in: undefined,
      update: renameTagInData,
    }),
    updateCommands({
      title: `Rename the block tag \`${SAND_SOUND_TAG.from}\` in commands`,
      update: renameTagInCommand,
    }),

    moveResources('advancement', ADVANCEMENTS),
    renameIdentifiers({
      registry: 'advancement',
      ids: ADVANCEMENTS,
      properties: ['parent'],
      in: 'advancement',
      commandArguments: { advancement: 3 },
    }),

    updateCommands({
      title: 'Rename `Particle` of area effect clouds to `custom_particle`',
      update: convertCloudCommand,
    }),
    updateObjects({
      title: 'Rename `Particle` of area effect clouds in JSON files',
      in: undefined,
      update: convertNestedCloud,
    }),
    updateObjects({
      title: 'Rename `Particle` of area effect clouds in entity predicates',
      in: ['advancement', 'predicate', 'loot_table', 'item_modifier', 'enchantment'],
      update: (predicate, { report }) => {
        if (typeof predicate.nbt !== 'string') return;
        predicate.nbt = mapEmbeddedData(predicate.nbt, (data) => {
          if (isObject(data)) convertCloudPattern(data, report);
          return data;
        });
      },
    }),

    updateItemComponent({
      title: 'Report inline variants in the `painting/variant` component',
      component: 'painting/variant',
      update: (components, report) => {
        if (!isObject(components.get('painting/variant'))) return;
        report.unsupported(
          'The `painting/variant` component no longer accepts an inline painting. Move it to a file in `data/<namespace>/painting_variant/` and use its id here.',
        );
      },
    }),
  ],
});
