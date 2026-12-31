import {
  customOperation,
  definePatch,
  moveResources,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import {
  addBiomesToClimateTags,
  convertPrecipitation,
  renameRabbitTag,
  renameRabbitTagInJson,
} from './biomes.ts';
import { convertDamagePredicates } from './damage-predicates.ts';
import { visitCommandObjects, visitNestedObjects } from './nested-data.ts';
import { addFallbackForMissingArguments } from './translations.ts';
import { convertWeatherDuration } from './weather.ts';

export default definePatch({
  summary:
    'Replaces the flags of damage predicates with damage type tags, adds units to weather durations, and adapts biomes.',
  packFormat: { from: 10, to: 12 },
  compatibility: 'verified',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.19.4 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/6FhxwlsyPpACdbPBbRlF0i.json',
    },
    {
      title: 'Technical changes in 1.19.4 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.19.4',
    },
  ],
  limitations: [
    'Placeholders without an argument (`%2$s`) are only migrated in translation keys. If a resource pack translates a key to a text with such placeholders, correct the resource pack.',
  ],
  operations: [
    updateObjects({
      title: 'Replace flags such as `is_projectile` in damage predicates with damage type `tags`',
      in: ['advancements', 'loot_tables', 'predicates', 'item_modifiers'],
      update: convertDamagePredicates,
    }),
    updateCommands({
      title: 'Add the unit to the duration of `/weather`',
      commands: 'weather',
      update: convertWeatherDuration,
    }),

    customOperation(
      'Add biomes to the tags that replaced hard-coded climate checks',
      addBiomesToClimateTags,
    ),
    updateJson({
      title: 'Replace the biome property `precipitation` with `has_precipitation`',
      in: 'worldgen/biome',
      update: convertPrecipitation,
    }),
    moveResources('tags/worldgen/biome', {
      'minecraft:only_allows_snow_and_gold_rabbits': 'minecraft:spawns_gold_rabbits',
    }),
    updateJson({
      title: 'Rename the biome tag `only_allows_snow_and_gold_rabbits` in JSON files',
      in: undefined,
      update: renameRabbitTagInJson,
    }),
    updateCommands({
      title: 'Rename the biome tag `only_allows_snow_and_gold_rabbits` in commands',
      commands: ['execute', 'fillbiome', 'locate'],
      update: (command) => {
        command.args = command.args.map(renameRabbitTag);
      },
    }),

    updateJson({
      title: 'Add a `fallback` to translations with missing arguments in JSON files',
      in: undefined,
      update: (json) => visitNestedObjects(json, addFallbackForMissingArguments),
    }),
    updateCommands({
      title: 'Add a `fallback` to translations with missing arguments in commands',
      update: (command) => visitCommandObjects(command, addFallbackForMissingArguments),
    }),
  ],
});
