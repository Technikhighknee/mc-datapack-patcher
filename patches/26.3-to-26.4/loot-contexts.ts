import {
  type Command,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  mapEmbeddedData,
  type Operation,
  type PatchContext,
  type Reporter,
  updateCommandData,
  updateCommands,
  updateObjects,
  withNamespace,
} from '#patch-api';

/** Elements that need a loot context that commands do not provide. */
const UNAVAILABLE_TYPES = ['apply_bonus', 'copy_state', 'enchanted_count_increase'];
const UNAVAILABLE_NUMBERS = ['enchantment_level'];
const UNAVAILABLE_SOURCES = [
  'attacker',
  'attacking_player',
  'block_entity',
  'direct_attacker',
  'interacting_entity',
  'target_entity',
  'tool',
];

/** Properties whose content is not evaluated or may refer to missing information. */
const UNCHECKED_PROPERTIES = new Set(['components', 'condition', 'item_filter', 'name', 'tag']);

const MESSAGE =
  'Commands do not provide the tool, attacker, block or enchantment level that this element needs. The game now rejects commands that use it.';

export const convertLootContexts: Operation[] = [
  updateObjects({
    title: 'Replace the loot table type `command` with `command_modifier`',
    in: 'loot_table',
    update: convertLootTableType,
  }),
  updateCommandData({
    title: 'Replace the loot table type `command` in commands',
    commands: ['loot'],
    update: convertLootTableType,
  }),
  updateCommands({
    title: 'Report inline predicates and item modifiers that commands cannot evaluate',
    commands: ['execute', 'item'],
    update: (command, { report }) => {
      for (const argument of findLootArguments(command)) {
        if (!/^[{[]/.test(argument)) continue;
        mapEmbeddedData(argument, (value) => {
          if (needsMissingContext(value)) report.unsupported(MESSAGE);
          return value;
        });
      }
    },
  }),
  customOperation(
    'Report predicate and item modifier files that commands cannot evaluate',
    (context) => {
      reportFiles(context, 'predicate', /\bpredicate(?:\s*=\s*!?|\s+)([a-z0-9_.:/-]+)/g);
      reportFiles(context, 'item_modifier', /\bitem\s[^#]*?\s([a-z0-9_.-]+:[a-z0-9_./-]+)\s*$/gm);
    },
  ),
];

function convertLootTableType(table: DataObject): void {
  if (Array.isArray(table.pools) && isSameId(table.type, 'command')) {
    table.type = 'minecraft:command_modifier';
  }
}

function findLootArguments({ args, name }: Command): string[] {
  return name.endsWith('execute')
    ? args.filter((_, index) => args[index - 1] === 'predicate')
    : args.slice(-1);
}

function needsMissingContext(value: DataValue): boolean {
  if (Array.isArray(value)) return value.some(needsMissingContext);
  if (!isObject(value)) return false;
  const isType = (types: string[]) => types.some((type) => isSameId(value.type, type));
  if (isType(UNAVAILABLE_TYPES) && value.condition === undefined) return true;
  if (isType(UNAVAILABLE_NUMBERS)) return true;
  if (value.condition === undefined && !isConditionOnEntity(value) && usesMissingSource(value)) {
    return true;
  }
  return Object.entries(value).some(
    ([key, child]) =>
      child !== undefined && !UNCHECKED_PROPERTIES.has(key) && needsMissingContext(child),
  );
}

/** These conditions are simply never true if the entity is missing. */
function isConditionOnEntity({ type }: DataObject): boolean {
  return isSameId(type, 'entity_properties') || isSameId(type, 'entity_scores');
}

function usesMissingSource({ entity, source, target }: DataObject): boolean {
  return [entity, source, target].some(
    (value) => typeof value === 'string' && UNAVAILABLE_SOURCES.includes(value),
  );
}

function reportFiles(context: PatchContext, registry: string, reference: RegExp): void {
  const usedInCommands = new Set(
    context
      .resources('function')
      .flatMap(({ path }) => [...context.readText(path).matchAll(reference)])
      .map((match) => withNamespace(match[1]!)),
  );
  for (const { id, path } of context.resources(registry)) {
    if (!usedInCommands.has(id)) continue;
    const json = context.readJson(path);
    if (json !== undefined && needsMissingContext(json)) reportFile(context.reportAt(path));
  }
}

function reportFile(report: Reporter): void {
  report.unsupported(MESSAGE);
}
