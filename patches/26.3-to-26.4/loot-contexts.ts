import {
  type Change,
  type Command,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  mapEmbeddedData,
  type Operation,
  type PatchContext,
  reference,
  updateCommands,
  visitObjects,
  withNamespace,
} from '#patch-api';

/*
 * Loot of mobs and blocks is also used for chests and by commands, where nobody attacks or mines.
 * Item modifiers that need the attacker or the tool had no effect there. Now, the game refuses to
 * load functions and worlds with such loot, unless a condition asks for the missing information
 * first. Measured on the official servers.
 */

/** What only exists when a mob dies, and what only exists when a block breaks. */
type Cause = 'entity' | 'block';

const ENTITIES = ['attacker', 'attacking_player', 'direct_attacker', 'target_entity'];
const OTHER_SOURCES = ['block_entity', 'interacting_entity', 'tool'];

/** Properties whose content is not evaluated or may refer to missing information. */
const UNCHECKED_PROPERTIES = new Set(['components', 'condition', 'item_filter', 'name', 'tag']);

const MESSAGE =
  'Commands do not provide the tool, attacker, block or enchantment level that this element needs. The game now rejects commands that use it.';

export const lootTableTypeChange: Change = {
  title: 'The loot table type `command` is called `command_modifier`',
  at: reference('context_key_set'),
  rename: { command: 'command_modifier' },
};

export const allowMissingContexts: Operation[] = [
  updateCommands({
    title: 'Loot, predicates and item modifiers in commands state what they need',
    commands: ['execute', 'item', 'loot'],
    update: (command, { report }) => {
      for (const index of findLootArguments(command)) {
        command.args[index] = mapEmbeddedData(command.args[index]!, (value) => {
          const updated = withConditions(value);
          if (needsMissingContext(updated)) report.unsupported(MESSAGE);
          return updated;
        });
      }
    },
  }),
  customOperation('Loot states what it needs if it is used elsewhere', (context) => {
    const usedPredicates = findUsed(context, /\bpredicate(?:\s*=\s*!?|\s+)([a-z0-9_.:/-]+)/g);
    const usedModifiers = findUsed(context, /\bitem\s[^#]*?\s([a-z0-9_.-]+:[a-z0-9_./-]+)\s*$/gm);
    updateFiles(context, 'predicate', usedPredicates);
    updateFiles(context, 'item_modifier', usedModifiers);
    updateLootTables(context, findUsed(context, /\bloot\s[^#\n]*?\sloot\s+([a-z0-9_.:/-]+)/g));
  }),
];

/** Returns the positions of inline loot data. */
function findLootArguments({ args, name }: Command): number[] {
  return args.flatMap((argument, index) => {
    const isLoot = name.endsWith('execute')
      ? args[index - 1] === 'predicate'
      : index === args.length - 1;
    return isLoot && /^[{[]/.test(argument) ? [index] : [];
  });
}

/** Returns what functions use, with one of the functions. */
function findUsed(context: PatchContext, reference: RegExp): Map<string, string> {
  return new Map(
    context
      .resources('function')
      .flatMap(({ path }) =>
        [...context.readText(path).matchAll(reference)].map(
          (match) => [withNamespace(match[1]!), path] as const,
        ),
      ),
  );
}

function updateFiles(
  context: PatchContext,
  registry: string,
  used: ReadonlyMap<string, string>,
): void {
  for (const { id, path } of context.resources(registry)) {
    const json = used.has(id) ? context.readJson(path) : undefined;
    if (json === undefined) continue;
    const updated = withConditions(json);
    context.writeJson(path, updated);
    if (needsMissingContext(updated)) context.reportAt(path).unsupported(MESSAGE);
  }
}

function updateLootTables(context: PatchContext, used: ReadonlyMap<string, string>): void {
  const tables = new Map(
    context.resources('loot_table').flatMap(({ id, path }) => {
      const table = path.endsWith('.json') ? context.readJson(path) : undefined;
      return isObject(table) ? [[id, { path, table, nested: findNestedTables(table) }]] : [];
    }),
  );
  const incomplete = new Set<string>();
  /** Visits a table and everything in it. Returns whether it contains vanilla loot of mobs. */
  const visit = (id: string, type: string, visited: Set<string>): boolean => {
    if (visited.has(id)) return false;
    visited.add(id);
    const entry = tables.get(id);
    if (!entry) return isVanillaLootOfMob(id) && !provides(type, 'entity');
    if ([...findCauses(entry.table)].some((cause) => !provides(type, cause))) incomplete.add(id);
    return entry.nested.map((nested) => visit(nested, type, visited)).includes(true);
  };

  for (const [id, { path, table }] of tables) {
    if (typeof table.type !== 'string' || !visit(id, table.type, new Set())) continue;
    context
      .reportAt(path)
      .info(
        `The type of this loot table was \`${table.type}\`, but it contains loot of mobs, which depends on the attacker. The game no longer loads that, so the type is \`minecraft:generic\` now. The loot stays the same.`,
      );
    table.type = 'minecraft:generic';
    incomplete.add(id);
  }
  for (const [id, path] of used) {
    if (!visit(id, 'command', new Set())) continue;
    context
      .reportAt(path)
      .unsupported(
        `\`/loot\` cannot use the loot table \`${id}\` any more, because it contains vanilla loot of mobs, which depends on the attacker. Copy that loot into your datapack and give each \`enchanted_count_increase\` the condition \`${JSON.stringify(CONDITION_BY_CAUSE.entity)}\`.`,
      );
  }
  for (const id of incomplete) {
    const { path, table } = tables.get(id)!;
    context.writeJson(path, withConditions(table));
  }
}

/** Whether loot tables of a type know the cause. Tables without a type are not checked. */
function provides(type: string, cause: Cause): boolean {
  return isSameId(type, 'generic') || isSameId(type, cause);
}

/** Nearly all mobs drop more if the weapon of the attacker is enchanted with looting. */
function isVanillaLootOfMob(id: string): boolean {
  return id.startsWith('minecraft:entities/') && id !== 'minecraft:entities/player';
}

function findNestedTables(table: DataObject): string[] {
  const nested: string[] = [];
  visitObjects(table, ({ type, value }) => {
    if (isSameId(type, 'loot_table') && typeof value === 'string')
      nested.push(withNamespace(value));
  });
  return nested;
}

function findCauses(table: DataObject): Set<Cause> {
  const causes = new Set<Cause>();
  visitObjects(table, (value) => {
    const condition = conditionFor(value);
    if (condition) causes.add(isSameId(condition.type, 'entity_properties') ? 'entity' : 'block');
  });
  return causes;
}

const CONDITION_BY_CAUSE = {
  entity: { type: 'minecraft:entity_properties', entity: 'attacker', predicate: {} },
  block: { type: 'minecraft:match_tool', predicate: {} },
};

/** Lets item modifiers ask for what they need, which has the same effect as before. */
function withConditions(data: DataValue): DataValue {
  return visitObjects(data, (modifier) => {
    const condition = conditionFor(modifier);
    if (!condition) return;
    const { condition: existing } = modifier;
    modifier.condition =
      existing === undefined
        ? condition
        : { type: 'minecraft:all_of', terms: [condition, existing] };
  });
}

/** Returns the condition that an item modifier needs to be valid everywhere. */
function conditionFor({ type, source, entity, condition }: DataObject): DataObject | undefined {
  if (condition !== undefined && asksForContext(condition)) return undefined;
  if (isSameId(type, 'enchanted_count_increase')) return { ...CONDITION_BY_CAUSE.entity };
  if (isSameId(type, 'apply_bonus') || isSameId(type, 'copy_state')) {
    return { ...CONDITION_BY_CAUSE.block };
  }
  const copies = ['copy_name', 'copy_components', 'copy_custom_data', 'fill_player_head'];
  if (!copies.some((name) => isSameId(type, name))) return undefined;
  const origin = source ?? entity;
  if (typeof origin !== 'string') return undefined;
  if (ENTITIES.includes(origin)) return { ...CONDITION_BY_CAUSE.entity, entity: origin };
  return OTHER_SOURCES.includes(origin) ? { ...CONDITION_BY_CAUSE.block } : undefined;
}

/** Whether a condition can only be true if the attacker or the tool is known. */
function asksForContext(condition: DataValue): boolean {
  if (!isObject(condition)) return false;
  const { type, entity, terms } = condition;
  if (isSameId(type, 'all_of')) return Array.isArray(terms) && terms.some(asksForContext);
  if (isSameId(type, 'killed_by_player') || isSameId(type, 'match_tool')) return true;
  return isSameId(type, 'entity_properties') && ENTITIES.includes(String(entity));
}

function needsMissingContext(value: DataValue): boolean {
  if (Array.isArray(value)) return value.some(needsMissingContext);
  if (!isObject(value)) return false;
  if (isSameId(value.type, 'enchantment_level')) return true;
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
    (value) => typeof value === 'string' && [...ENTITIES, ...OTHER_SOURCES].includes(value),
  );
}
