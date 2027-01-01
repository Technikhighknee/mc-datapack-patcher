import {
  applyChanges,
  customOperation,
  definePatch,
  reference,
  type,
  updateCommands,
} from '#patch-api';
import { addBiomesToClimateTags, convertPrecipitation } from './biomes.ts';
import { convertDamageType, TAGS_BY_FLAG } from './damage-predicates.ts';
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
    customOperation(
      'Add biomes to the tags that replaced hard-coded climate checks',
      addBiomesToClimateTags,
    ),
    applyChanges([
      {
        title: 'Damage predicates have `tags` instead of flags such as `is_projectile`',
        at: type('DamageSourcePredicate'),
        update: convertDamageType,
        mentions: Object.keys(TAGS_BY_FLAG),
      },
      {
        title: 'Biomes have `has_precipitation` instead of `precipitation`',
        at: type('Biome'),
        update: convertPrecipitation,
        mentions: ['precipitation'],
      },
      {
        title: 'The biome tag `only_allows_snow_and_gold_rabbits` is called `spawns_gold_rabbits`',
        at: reference('tags/worldgen/biome'),
        rename: { only_allows_snow_and_gold_rabbits: 'spawns_gold_rabbits' },
      },
      {
        title: 'Translations with missing arguments need a `fallback`',
        at: type('TextObject'),
        update: addFallbackForMissingArguments,
        mentions: ['translate'],
      },
    ]),
    updateCommands({
      title: 'Add the unit to the duration of `/weather`',
      commands: 'weather',
      update: convertWeatherDuration,
    }),
  ],
});
