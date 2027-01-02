/**
 * Mistakes that some Minecraft versions forgive. All of this was measured on the official servers,
 * because the release notes do not mention it.
 */
import type { JsonDeviation } from '../formats/json.ts';
import { directoryNames } from './registries.ts';
import { compareVersions } from './versions.ts';

interface VersionRange {
  since?: string;
  until?: string;
}

/** The game has three JSON readers, and each of them became strict in its own way. */
type Reader = 'resources' | 'tags' | 'registries';

/** Everything else, such as `worldgen` and `damage_type`, belongs to a registry. */
const RESOURCES = new Set(
  ['advancement', 'item_modifier', 'loot_table', 'predicate', 'recipe'].flatMap(directoryNames),
);

type Tolerance = Partial<Record<Reader, VersionRange>>;

const LENIENT: Tolerance = {
  resources: { since: '1.21.2', until: '1.21.6' },
  tags: { since: '1.19', until: '1.21.6' },
  registries: { until: '1.21.6' },
};

/** The JSON library of the game only rejects this if it is told to be strict. */
const UNTIL_STRICT: Tolerance = {
  resources: { until: '1.21.6' },
  tags: { until: '1.21.6' },
  registries: { until: '1.21.6' },
};

const TOLERANCES: Record<JsonDeviation, Tolerance> = {
  comments: LENIENT,
  'unusual-quotes': LENIENT,
  'unusual-separators': LENIENT,
  'line-breaks': UNTIL_STRICT,
  'escaped-apostrophes': UNTIL_STRICT,
  'trailing-content': { resources: { until: '1.21.2' }, tags: { until: '1.19' } },
  'trailing-commas': {},
  'missing-commas': {},
};

/** Whether a version loads the files of a directory with a spelling that is not allowed in JSON. */
export function toleratesInJson(
  version: string,
  deviation: JsonDeviation,
  directory: string,
): boolean {
  const reader = directory.startsWith('tags/')
    ? 'tags'
    : RESOURCES.has(directory)
      ? 'resources'
      : 'registries';
  const range = TOLERANCES[deviation][reader];
  return range !== undefined && includes(range, version);
}

/**
 * Whether a function works although one of its commands ends too early, as in `execute as @a run`.
 * Since 1.20.3 such a command prevents the whole function from loading.
 */
export function skipsIncompleteCommands(version: string): boolean {
  return includes({ until: '1.20.3' }, version);
}

/** Whether one character after a text component is ignored, as in `{"text":"a"}}`. */
export function ignoresCharacterAfterText(version: string): boolean {
  return includes({ until: '1.20.5' }, version);
}

/** Whether text components in commands must be written as JSON instead of SNBT. */
export function readsTextAsJson(version: string): boolean {
  return includes({ until: '1.21.5' }, version);
}

/** `until` is the first version that no longer belongs to the range. */
function includes({ since, until }: VersionRange, version: string): boolean {
  return (
    (since === undefined || compareVersions(version, since) >= 0) &&
    (until === undefined || compareVersions(version, until) < 0)
  );
}
