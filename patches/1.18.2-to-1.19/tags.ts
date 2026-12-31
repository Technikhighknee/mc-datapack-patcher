import {
  createIdMapper,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type PatchContext,
  type Reporter,
  withNamespace,
} from '#patch-api';

const GAME_EVENTS = {
  block_press: 'block_activate',
  block_switch: 'block_activate',
  block_unpress: 'block_deactivate',
  block_unswitch: 'block_deactivate',
  drinking_finish: 'drink',
  elytra_free_fall: 'elytra_glide',
  entity_damaged: 'entity_damage',
  entity_killed: 'entity_die',
  fishing_rod_cast: 'item_interact_start',
  fishing_rod_reel_in: 'item_interact_finish',
  mob_interact: 'entity_interact',
  ravager_roar: 'entity_roar',
  ring_bell: 'block_change',
  shulker_close: 'container_close',
  shulker_open: 'container_open',
  wolf_shaking: 'entity_shake',
};

const BLOCK_TAGS = {
  carpets: 'wool_carpets',
  polar_bears_spawnable_on_in_frozen_ocean: 'polar_bears_spawnable_on_alternate',
};

const ITEM_TAGS = {
  carpets: 'wool_carpets',
  occludes_vibration_signals: 'dampens_vibrations',
};

export const MOVED_BLOCK_TAGS = withFullIds(BLOCK_TAGS);
export const MOVED_ITEM_TAGS = withFullIds(ITEM_TAGS);

const renameGameEvent = createIdMapper(GAME_EVENTS);
const renameBlockTag = createIdMapper(BLOCK_TAGS);
const renameItemTag = createIdMapper(ITEM_TAGS);

/** Several old events became the same new event, so duplicates are removed. */
export function convertGameEventTag(tag: DataValue, report: Reporter): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  const seen = new Set<string>();
  tag.values = tag.values
    .map((entry) => mapTagEntry(entry, renameGameEvent))
    .filter((entry) => {
      const id = isObject(entry) ? entry.id : entry;
      if (typeof id !== 'string') return true;
      const fullId = withNamespace(id);
      if (fullId === 'minecraft:minecart_moving') {
        report.unsupported(
          'The game event `minecart_moving` was removed. Remove it from this tag or choose another event.',
        );
      }
      const isNew = !seen.has(fullId);
      seen.add(fullId);
      return isNew;
    });
}

/** `#carpets` in tag files, where the directory decides which registry is meant. */
export function convertTagReferences(tag: DataValue, isItemTag: boolean): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  const rename = isItemTag ? renameItemTag : renameBlockTag;
  tag.values = tag.values.map((entry) => mapTagEntry(entry, (id) => renameReference(id, rename)));
}

function mapTagEntry(entry: DataValue, rename: (id: string) => string | undefined): DataValue {
  if (typeof entry === 'string') return rename(entry) ?? entry;
  if (isObject(entry) && typeof entry.id === 'string') {
    return { ...entry, id: rename(entry.id) ?? entry.id };
  }
  return entry;
}

function renameReference(
  text: string,
  rename: (id: string) => string | undefined,
): string | undefined {
  const renamed = text.startsWith('#') ? rename(text.slice(1)) : undefined;
  return renamed && `#${renamed}`;
}

/** `#carpets` in block and item arguments. */
export function convertTagArgument(argument: string, isItemTag: boolean): string {
  const match = /^#([\w:./-]+)([\s\S]*)$/.exec(argument);
  if (!match) return argument;
  const renamed = (isItemTag ? renameItemTag : renameBlockTag)(match[1]!);
  return renamed ? `#${renamed}${match[2]}` : argument;
}

/** `{"tag": "carpets"}` in recipes, loot tables and predicates. */
export function convertTagProperties(value: DataValue, property = ''): void {
  if (Array.isArray(value)) {
    for (const item of value) convertTagProperties(item, property);
  } else if (isObject(value)) {
    renameTagProperty(value, 'tag', property === 'block' ? renameBlockTag : renameItemTag);
    if (isSameId(value.type, 'tag')) renameTagProperty(value, 'name', renameItemTag);
    for (const [key, child] of Object.entries(value)) {
      if (child !== undefined) convertTagProperties(child, key);
    }
  }
}

function renameTagProperty(
  object: DataObject,
  property: string,
  rename: (id: string) => string | undefined,
): void {
  const tag = object[property];
  if (typeof tag === 'string') object[property] = rename(tag) ?? tag;
}

/** Block tags in features, structures and dimensions. */
export function convertWorldgenTags(value: DataValue): DataValue {
  if (typeof value === 'string') return renameReference(value, renameBlockTag) ?? value;
  if (Array.isArray(value)) return value.map(convertWorldgenTags);
  if (isObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (child !== undefined) value[key] = convertWorldgenTags(child);
    }
  }
  return value;
}

export function reportRemovedPointsOfInterest(context: PatchContext): void {
  for (const file of context.resources('tags/point_of_interest_type')) {
    if (/"(?:minecraft:)?(?:unemployed|nitwit)"/.test(context.readText(file.path))) {
      context
        .reportAt(file.path)
        .unsupported(
          'The points of interest `unemployed` and `nitwit` were removed. Remove them from this tag.',
        );
    }
  }
}

function withFullIds(ids: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(ids).map(([from, to]) => [withNamespace(from), withNamespace(to)]),
  );
}
