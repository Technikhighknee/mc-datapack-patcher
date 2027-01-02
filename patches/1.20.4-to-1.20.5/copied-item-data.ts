import {
  type Command,
  type CommandLocation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type PatchContext,
  type ResourceFile,
  updateCommands,
  withNamespace,
} from '#patch-api';

/*
 * `copy_nbt` could write all data of items. Its replacement only writes custom data, but commands
 * can still write everything to an item that an entity displays. So the commands that use such an
 * item modifier or loot table copy the remaining data themselves. They are generated as commands
 * for 1.20.4, and all other changes of this patch apply to them.
 */

/** Item data of the game that is still at a single place, so that commands can copy it. */
const GAME_DATA =
  /^(?:Enchantments|StoredEnchantments|Damage|CustomModelData|Unbreakable|RepairCost|AttributeModifiers|Trim|LodestonePos|LodestoneDimension|LodestoneTracked|SkullOwner|Potion|CustomPotionColor|CustomPotionEffects|ChargedProjectiles|display\.(?:Name|Lore|color))(?!\w)/;

/** The target of operations that copy the complete data of another item. */
const EVERYTHING = '{}';

const STORAGE = 'datapack_patcher:item';
/** The entities whose items change, and the one whose item changes right now. */
const TARGET = 'datapack_patcher.target';
const HOLDER = 'datapack_patcher.holder';
const DROP = 'datapack_patcher.drop';
const TARGETS = `@e[tag=${TARGET}]`;

interface Copy {
  /** Where `data modify` reads, e.g. `storage example:data`. */
  source: string;
  from: string;
  to: string;
  action: string;
}

/** Loot functions, or copies that commands have to do between them. */
type Phase = { functions: DataObject[]; id?: string } | { copies: Copy[] };

interface Split {
  /** The file without the first copies and everything after them. */
  content: DataValue;
  isEmpty: boolean;
  phases: Phase[];
}

interface SplitFile extends Split {
  /** The identifier of the file with this content. */
  id: string;
}

type Use = { id: string } & (
  | { kind: 'entity' | 'block'; target: string; slot: string }
  | { kind: 'spawn' | 'give'; target: string }
);

export function copyItemDataWithCommands(context: PatchContext): void {
  const files = {
    item: findCopies(context, 'item_modifiers'),
    loot: findCopies(context, 'loot_tables'),
  };
  if (files.item.size + files.loot.size === 0) return;

  const visitUses = (visit: (use: Use, command: Command, location: CommandLocation) => void) =>
    updateCommands({
      title: '',
      commands: ['item', 'loot'],
      update: (command, location) => {
        const use = location.isCompared ? undefined : findUse(command);
        if (use) visit(use, command, location);
      },
    }).apply(context);

  for (const kind of ['item', 'loot'] as const) {
    const uses = new Map<string, number>();
    visitUses(({ id }, { name }) => {
      if (isSameId(name, kind) && files[kind].has(id)) uses.set(id, (uses.get(id) ?? 0) + 1);
    });
    const ready = new Map<string, SplitFile>();
    for (const [id, count] of uses) {
      const { file, ...split } = files[kind].get(id)!;
      // Other commands and files still need the complete file, and the loot changes report it.
      const isShared = countReferences(context, file) > count;
      const newId = isShared ? createFile(context, file, 'start', split.content) : id;
      if (!isShared) context.writeJson(file.path, split.content);
      split.phases = split.phases.map((phase, index) =>
        'copies' in phase
          ? phase
          : { ...phase, id: createModifier(context, file, `step_${index}`, phase.functions) },
      );
      ready.set(id, { ...split, id: newId });
    }
    visitUses((use, command, location) => {
      const split = isSameId(command.name, kind) ? ready.get(use.id) : undefined;
      if (!split) return;
      const id = location.createFunction(replaceCommand(command, use, split, location));
      command.name = 'function';
      command.args = [id];
      location.report.info(
        'Loot functions can only copy custom data to items now, so a function copies the other data with commands.',
      );
    });
  }
}

// ---- Files ----

function findCopies(
  context: PatchContext,
  registry: string,
): Map<string, Split & { file: ResourceFile }> {
  const found = new Map<string, Split & { file: ResourceFile }>();
  const known = new Set<string>();
  const ambiguous = new Set<string>();
  for (const file of context.resources(registry)) {
    // Commands cannot know which of several files with the same name the game uses.
    if (known.has(file.id)) ambiguous.add(file.id);
    known.add(file.id);
    if (!context.readText(file.path).includes('copy_nbt')) continue;
    const content = context.readJson(file.path);
    if (content === undefined) continue;
    const split = registry === 'item_modifiers' ? splitModifier(content) : splitLootTable(content);
    if (split && split.phases.length > 0) found.set(file.id, { file, ...split });
  }
  for (const id of ambiguous) found.delete(id);
  return found;
}

function splitModifier(content: DataValue): Split | undefined {
  const split = splitFunctions(Array.isArray(content) ? content : [content]);
  return split && { content: split.first, isEmpty: split.first.length === 0, phases: split.phases };
}

/** The table has to create a single item, and the same must happen to all items it can be. */
function splitLootTable(table: DataValue): Split | undefined {
  if (!isObject(table) || !Array.isArray(table.pools) || table.pools.length !== 1) return undefined;
  const [pool] = table.pools;
  if (!isObject(pool) || Number(pool.rolls ?? 1) !== 1) return undefined;
  const entries = itemEntries(pool.entries);
  if (!entries) return undefined;
  const outer = [pool, table].flatMap(({ functions }) =>
    Array.isArray(functions) ? functions : [],
  );
  const all = entries.map((entry) => {
    const own = Array.isArray(entry.functions) ? entry.functions : [];
    return { entry, split: splitFunctions([...own, ...outer]) };
  });
  const phases = all[0]?.split?.phases ?? [];
  const isSame = all.every(
    ({ split }) => split && JSON.stringify(split.phases) === JSON.stringify(phases),
  );
  // Commands that change items do not know everything that loot tables know.
  const isConditional = phases.some(
    (phase) => 'functions' in phase && phase.functions.some(({ conditions }) => conditions),
  );
  if (!isSame || isConditional || phases.length === 0) return undefined;
  for (const { entry, split } of all) entry.functions = split!.first;
  delete pool.functions;
  delete table.functions;
  return { content: table, isEmpty: false, phases };
}

/** All items that the entries can create. Undefined if something else decides about them. */
function itemEntries(entries: DataValue | undefined): DataObject[] | undefined {
  if (!Array.isArray(entries)) return undefined;
  const items: DataObject[] = [];
  for (const entry of entries) {
    if (!isObject(entry)) return undefined;
    if (isSameId(entry.type, 'item')) items.push(entry);
    else if (isSameId(entry.type, 'alternatives')) {
      const children = itemEntries(entry.children);
      if (!children || entry.functions !== undefined) return undefined;
      items.push(...children);
    } else if (!isSameId(entry.type, 'empty')) return undefined;
  }
  return items;
}

/** Returns undefined if commands cannot do the same as these functions. */
function splitFunctions(
  functions: readonly DataValue[],
): { first: DataObject[]; phases: Phase[] } | undefined {
  const first: DataObject[] = [];
  const phases: Phase[] = [];
  const addFunction = (lootFunction: DataObject) => {
    const last = phases.at(-1);
    const isIndependent = phases.every(
      (phase) => 'copies' in phase && phase.copies.every((copy) => ignores(lootFunction, copy)),
    );
    if (isIndependent) first.push(lootFunction);
    else if (last && 'functions' in last) last.functions.push(lootFunction);
    else phases.push({ functions: [lootFunction] });
  };
  for (const lootFunction of functions) {
    if (!isObject(lootFunction)) return undefined;
    const { ops, conditions } = lootFunction;
    const source = isSameId(lootFunction.function, 'copy_nbt')
      ? sourceOf(lootFunction.source)
      : undefined;
    if (!source || !Array.isArray(ops)) {
      addFunction(lootFunction);
      continue;
    }
    const copies: Copy[] = [];
    const others = ops.filter((operation) => {
      const copy = isObject(operation) ? toCopy(operation, source) : undefined;
      if (copy) copies.push(copy);
      return !copy;
    });
    if (copies.length > 0) {
      if (conditions !== undefined) return undefined;
      const last = phases.at(-1);
      if (last && 'copies' in last) last.copies.push(...copies);
      else phases.push({ copies });
    }
    if (others.length > 0) addFunction({ ...lootFunction, ops: others });
  }
  return { first, phases };
}

function sourceOf(source: DataValue | undefined): string | undefined {
  if (source === 'this') return 'entity @s';
  if (!isObject(source)) return undefined;
  if (isSameId(source.type, 'context')) return sourceOf(source.target);
  return isSameId(source.type, 'storage') && typeof source.source === 'string'
    ? `storage ${source.source}`
    : undefined;
}

function toCopy({ source: from, target: to, op }: DataObject, source: string): Copy | undefined {
  if (typeof from !== 'string' || typeof to !== 'string') return undefined;
  const isComplete = to === EVERYTHING && op === 'merge' && /(?:^|\.)tag$/.test(from);
  if (!isComplete && !GAME_DATA.test(to)) return undefined;
  const action = { replace: 'set', append: 'append', merge: 'merge' }[String(op)];
  return action ? { source, from, to, action } : undefined;
}

/** Whether a function has the same result before and after the copy. */
function ignores(lootFunction: DataObject, { to }: Copy): boolean {
  if (isSameId(lootFunction.function, 'set_count')) return true;
  if (to === EVERYTHING) return false;
  if (isSameId(lootFunction.function, 'copy_nbt')) return true;
  const { tag } = lootFunction;
  return (
    isSameId(lootFunction.function, 'set_nbt') &&
    typeof tag === 'string' &&
    !tag.includes(/^\w+/.exec(to)![0])
  );
}

function createFile(
  context: PatchContext,
  { id, registry }: Pick<ResourceFile, 'id' | 'registry'>,
  step: string,
  content: DataValue,
): string {
  const name = `${id.replace(':', '/')}_${step}`;
  context.writeJson(`data/datapack_patcher/${registry}/${name}.json`, content);
  return `datapack_patcher:${name}`;
}

const createModifier = (
  context: PatchContext,
  { id }: ResourceFile,
  step: string,
  functions: DataObject[],
) => createFile(context, { id, registry: 'item_modifiers' }, step, functions);

/** How often commands and files mention a loot table or item modifier. */
function countReferences(context: PatchContext, file: ResourceFile): number {
  const id = file.id.replace(/^minecraft:/, '');
  const pattern = new RegExp(`(?<![\\w/.-])${id.replaceAll('.', '\\.')}(?![\\w/.-])`, 'g');
  const isModifier = file.registry === 'item_modifiers';
  let count = 0;
  for (const { path } of context.resources()) {
    if (!/\.(?:mcfunction|json)$/.test(path)) continue;
    const text = context.readText(path);
    if (!text.includes(id)) continue;
    const isFunction = path.endsWith('.mcfunction');
    // Other files can have the same name, e.g. the function that uses an item modifier.
    const parts = isFunction
      ? text.split('\n').filter((line) => !/^\s*#/.test(line))
      : [text.replace(/"function"\s*:\s*"[^"]*"/g, (name) => (/reference/.test(name) ? name : ''))];
    const mayUse = isModifier ? /\bitem\b|reference/ : /loot|table/i;
    for (const part of parts) if (mayUse.test(part)) count += part.match(pattern)?.length ?? 0;
  }
  return count;
}

// ---- Commands ----

/** Finds what a command does with a single item from a loot table or item modifier. */
function findUse({ name, args }: Command): Use | undefined {
  const use = isSameId(name, 'item') ? findModification(args) : findLoot(args);
  const isMacro = args.some((argument) => argument.includes('$('));
  return use && !isMacro ? { ...use, id: withNamespace(use.id) } : undefined;
}

function findModification(args: readonly string[]): Use | undefined {
  const [action] = args;
  const place = findSlot(args);
  if (!place) return undefined;
  const { rest, ...target } = place;
  if (action === 'modify') return rest.length === 1 ? { ...target, id: rest[0]! } : undefined;
  const length = rest[1] === 'entity' ? 5 : 7;
  const isCopy = action === 'replace' && rest[0] === 'from' && rest.length === length;
  return isCopy ? { ...target, id: rest.at(-1)! } : undefined;
}

function findLoot(args: readonly string[]): Use | undefined {
  const [action, target = ''] = args;
  const tableOf = (rest: readonly string[]) =>
    rest.length === 2 && rest[0] === 'loot' ? rest[1] : undefined;
  if (action === 'give') {
    const id = tableOf(args.slice(2));
    return id ? { kind: 'give', target, id } : undefined;
  }
  if (action === 'spawn') {
    const id = tableOf(args.slice(4));
    return id ? { kind: 'spawn', target: args.slice(1, 4).join(' '), id } : undefined;
  }
  const place = action === 'replace' ? findSlot(args) : undefined;
  if (!place) return undefined;
  const { rest, ...slot } = place;
  const id = tableOf(rest[0] === '1' ? rest.slice(1) : rest);
  return id ? { ...slot, id } : undefined;
}

function findSlot(args: readonly string[]) {
  const [, kind] = args;
  if (kind !== 'entity' && kind !== 'block') return undefined;
  const end = kind === 'entity' ? 3 : 5;
  const target = args.slice(2, end).join(' ');
  return { kind, target, slot: args[end] ?? '', rest: args.slice(end + 1) } as const;
}

/** The commands that do the same as a command that uses a file with copies. */
function replaceCommand(
  command: Command,
  use: Use,
  split: SplitFile,
  location: CommandLocation,
): string[] {
  const copies = split.phases.flatMap((phase) => ('copies' in phase ? phase.copies : []));
  const start = [
    `data remove storage ${STORAGE} copies`,
    ...copies.map(
      ({ source, from, to }) =>
        `data modify storage ${STORAGE} copies.${nameOf(to)} set from ${source} ${from}`,
    ),
  ];
  if (use.kind === 'spawn' || use.kind === 'give') {
    return [...start, ...createLoot(use, split, location)];
  }

  const args = [...command.args];
  args[args.length - 1] = split.id;
  const isModification = isSameId(command.name, 'item') && args[0] === 'modify';
  const original = split.isEmpty && isModification ? [] : [[command.name, ...args].join(' ')];
  const { target, slot } = use as Extract<Use, { slot: string }>;
  const isBlock = use.kind === 'block';
  const item = `${isBlock ? `block ${target}` : `entity ${TARGETS}`} ${slot}`;
  const steps = split.phases.map((phase) => {
    if ('functions' in phase) return `item modify ${item} ${phase.id}`;
    const edit = (holder: string) =>
      location.createFunction([
        '# Runs as an invisible entity, because commands cannot change the items of players.',
        `item replace entity @s container.0 from ${holder} ${slot}`,
        'execute unless data entity @s item.id run return run kill @s',
        ...editItem(phase.copies),
        `execute if data entity @s item.id run item replace ${holder} ${slot} from entity @s container.0`,
        'kill @s',
      ]);
    if (isBlock) {
      return `execute positioned ${target} summon item_display run function ${edit('block ~ ~ ~')}`;
    }
    const editFor = location.createFunction([
      `tag @s add ${HOLDER}`,
      `execute at @s summon item_display run function ${edit(`entity @e[tag=${HOLDER},limit=1]`)}`,
      `tag @s remove ${HOLDER}`,
    ]);
    return `execute as ${TARGETS} run function ${editFor}`;
  });
  return isBlock
    ? [...start, ...original, ...steps]
    : // The first change can already affect which entities the selector finds.
      [
        ...start,
        `tag ${target} add ${TARGET}`,
        ...original,
        ...steps,
        `tag ${TARGETS} remove ${TARGET}`,
      ];
}

/** Prepares an item in an invisible entity before players or the world get it. */
function createLoot(
  { kind, target }: { kind: 'spawn' | 'give'; target: string },
  { id, phases }: SplitFile,
  { createFunction }: CommandLocation,
): string[] {
  const holder = `@e[tag=${TARGET},limit=1]`;
  const drop = `@e[tag=${DROP},limit=1]`;
  const isGift = kind === 'give';
  const deliver = createFunction([
    `execute unless data entity ${holder} item.id run return fail`,
    `summon item ~ ~ ~ {Tags:["${DROP}"],PickupDelay:${isGift ? '0s' : '10s,Motion:[0.0d,0.2d,0.0d]'},Item:{id:"minecraft:stone",Count:1b}}`,
    `data modify entity ${drop} Item set from entity ${holder} item`,
    // Nobody else can pick it up.
    ...(isGift ? [`data modify entity ${drop} Owner set from entity @s UUID`] : []),
    `tag ${drop} remove ${DROP}`,
  ]);
  const where = isGift ? `at ${target}` : `positioned ${target}`;
  return [
    `execute ${where} summon item_display run tag @s add ${TARGET}`,
    `loot replace entity ${holder} container.0 loot ${id}`,
    ...phases.map((phase) =>
      'functions' in phase
        ? `item modify entity ${holder} container.0 ${phase.id}`
        : `execute as ${holder} if data entity @s item.id run function ${createFunction(editItem(phase.copies))}`,
    ),
    `execute ${isGift ? `as ${target} at @s` : where} run function ${deliver}`,
    `kill ${TARGETS}`,
  ];
}

/** Changes the item that the executing entity displays. */
function editItem(copies: readonly Copy[]): string[] {
  const item = `storage ${STORAGE} item`;
  return [
    `data remove ${item}`,
    `data modify ${item} set from entity @s item`,
    ...new Set(copies.flatMap(prepareTarget)),
    ...copies.map(
      ({ to, action }) =>
        `data modify ${item}.tag${to === EVERYTHING ? '' : `.${to}`} ${action} from storage ${STORAGE} copies.${nameOf(to)}`,
    ),
    `data modify entity @s item set from ${item}`,
  ];
}

/** Places with a name of their own keep what is known about the data, e.g. that it is text. */
const nameOf = (path: string) => (path === EVERYTHING ? 'data' : path.replace(/\W+/g, '_'));

function prepareTarget({ to }: Copy): string[] {
  if (to === EVERYTHING) {
    // These lists are objects now, which would keep entries that only the old item has.
    return ['Enchantments', 'StoredEnchantments'].map(
      (list) =>
        `execute if data storage ${STORAGE} copies.${nameOf(EVERYTHING)}.${list} run data remove storage ${STORAGE} item.tag.${list}`,
    );
  }
  // The position is an array now, which has to be complete before its parts can be replaced.
  const position = `storage ${STORAGE} item.tag.LodestonePos`;
  return to.startsWith('LodestonePos.')
    ? [`execute unless data ${position} run data modify ${position} set value {X:0,Y:0,Z:0}`]
    : [];
}
