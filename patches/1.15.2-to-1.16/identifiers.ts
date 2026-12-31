import {
  type Command,
  createIdMapper,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  parseStructuredArgument,
  renderStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';

export const LOOT_TABLES = {
  'minecraft:entities/zombie_pigman': 'minecraft:entities/zombified_piglin',
};

const renameEntity = createIdMapper({ zombie_pigman: 'zombified_piglin' });
const renameItem = createIdMapper({ zombie_pigman_spawn_egg: 'zombified_piglin_spawn_egg' });
const renameBiome = createIdMapper({ nether: 'nether_wastes' });
const renameLootTable = createIdMapper(LOOT_TABLES);
const renameSound = createIdMapper({
  'entity.zombie_pigman.ambient': 'entity.zombified_piglin.ambient',
  'entity.zombie_pigman.angry': 'entity.zombified_piglin.angry',
  'entity.zombie_pigman.death': 'entity.zombified_piglin.death',
  'entity.zombie_pigman.hurt': 'entity.zombified_piglin.hurt',
  'music.nether': 'music.nether.nether_wastes',
});

type Rename = (id: string) => string | undefined;

/** Renames identifiers at every position where a command expects them. */
export function renameInCommand(command: Command): void {
  const { args } = command;
  const renameArgument = (index: number, rename: Rename) => {
    if (args[index] !== undefined) args[index] = renameHead(args[index], rename);
  };
  switch (withoutDefaultNamespace(command.name)) {
    case 'summon':
      renameArgument(0, renameEntity);
      break;
    case 'give':
    case 'clear':
      renameArgument(1, renameItem);
      break;
    case 'replaceitem':
      renameArgument(args[0] === 'block' ? 5 : 3, renameItem);
      break;
    case 'playsound':
      renameArgument(0, renameSound);
      break;
    case 'stopsound':
      renameArgument(2, renameSound);
      break;
    case 'locate':
      if (args[0] !== undefined) args[0] = args[0].toLowerCase();
      break;
    case 'loot':
      args.forEach((argument, index) => {
        if (argument === 'loot' || argument === 'fish') renameArgument(index + 1, renameLootTable);
      });
      break;
    case 'scoreboard':
      if (args[0] === 'objectives' && args[1] === 'add') args[3] = renameCriterion(args[3] ?? '');
      break;
  }
  command.args = args.map((argument, index) =>
    index < command.freeTextStart && argument.startsWith('@')
      ? renameInSelector(argument)
      : argument,
  );
}

function renameHead(argument: string, rename: Rename): string {
  const structured = parseStructuredArgument(argument);
  structured.head = rename(structured.head) ?? structured.head;
  return renderStructuredArgument(structured);
}

function renameInSelector(argument: string): string {
  const selector = parseStructuredArgument(argument);
  for (const entry of selector.brackets ?? []) {
    if (entry.key.trim() !== 'type') continue;
    const [prefix] = /^\s*!?\s*/.exec(entry.value)!;
    const id = entry.value.slice(prefix.length);
    entry.value = prefix + (renameEntity(id) ?? id);
  }
  return renderStructuredArgument(selector);
}

/** Statistics are written as `minecraft.killed:minecraft.zombie_pigman`. */
function renameCriterion(criterion: string): string {
  const match =
    /^((?:minecraft\.)?(?:killed|killed_by|crafted|used|picked_up|dropped):)([a-z0-9_.]+)$/.exec(
      criterion,
    );
  if (!match) return criterion;
  const id = match[2]!.replace('.', ':');
  const renamed = renameEntity(id) ?? renameItem(id);
  return renamed ? match[1] + renamed.replace(':', '.') : criterion;
}

/** Renames identifiers in recipes, loot tables, predicates and advancements. */
export function renameInJson(object: DataObject): void {
  renameProperties(object, ['type'], renameEntity);
  renameProperties(object, ['item', 'result'], renameItem);
  renameProperties(object, ['biome'], renameBiome);
  renameProperties(object, ['loot'], renameLootTable);
  if (isSameId(object.type, 'item')) renameProperties(object, ['name'], renameItem);
  if (isSameId(object.type, 'loot_table')) renameProperties(object, ['name'], renameLootTable);
}

/** Renames identifiers in item, block and entity data. */
export function renameInData(compound: DataObject): void {
  renameProperties(compound, ['id'], (id) => renameEntity(id) ?? renameItem(id));
  renameProperties(compound, ['DeathLootTable', 'LootTable'], renameLootTable);
  renameProperties(compound, ['SoundEvent'], renameSound);
}

export function renameTagEntries(json: DataValue): void {
  if (isObject(json))
    renameProperties(json, ['values'], (id) => renameEntity(id) ?? renameItem(id));
}

function renameProperties(object: DataObject, properties: string[], rename: Rename): void {
  const renameValue = (value: DataValue): DataValue => {
    if (Array.isArray(value)) return value.map(renameValue);
    return typeof value === 'string' ? (rename(value) ?? value) : value;
  };
  for (const property of properties) {
    const value = object[property];
    if (value !== undefined) object[property] = renameValue(value);
  }
}
