import {
  asNumber,
  type Command,
  type CommandLocation,
  type DataObject,
  defineTag,
  isSameId,
  Literal,
  type PatchContext,
  parseSelector,
  updateCommands,
} from '#patch-api';

/*
 * Servers told the level of an effect to clients as a signed byte until 1.20.4, so clients
 * understood 255 as -1. Only what the client of a player calculates depends on that: how the
 * player jumps and levitates, and how fast they dig. Servers always used the level as it is, which
 * is why all other effects and all other entities behave as before. Measured with 18 effects on
 * the servers of 1.20.4 and 1.20.5.
 */
interface StrongEffect {
  /** The attributes that do the same as the clients did. The identifiers must stay the same. */
  modifiers: { attribute: string; id: string; change(level: number): number; operation: string }[];
  /** What the level did to players. */
  before(level: number): string;
  now: string;
  difference?: string;
}

/** Levels as clients understood them, so that 255 is 0. */
const understood = (level: number) => level - 255;

/** The velocity of a jump, and how much every level of `jump_boost` adds to it. */
const JUMP_VELOCITY = 0.42;
const jumpVelocity = (level: number) => Math.max(0, JUMP_VELOCITY + 0.1 * understood(level));

/** How fast levitating players finally move per tick, given the drag of the air. */
const levitationSpeed = (level: number) =>
  (0.98 * 0.2 * 0.05 * understood(level)) / (1 - 0.98 * 0.8);
/**
 * The gravity with which players finally fall at a speed, compared with the usual one of 0.08. The
 * game ignores speeds below 0.003, so players would not start to fall with less than the minimum.
 */
const MINIMAL_GRAVITY = 0.04;
const gravityFor = (speed: number) =>
  speed === 0 ? 0 : Math.max((-speed * (1 - 0.98)) / 0.98 / 0.08, MINIMAL_GRAVITY);

const EFFECTS: Record<string, StrongEffect> = {
  jump_boost: {
    modifiers: [
      {
        attribute: 'generic.jump_strength',
        id: '9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a01',
        change: (level) => jumpVelocity(level) / JUMP_VELOCITY - 1,
        operation: 'add_multiplied_total',
      },
      {
        attribute: 'generic.safe_fall_distance',
        id: '9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a02',
        change: (level) => level + 1,
        operation: 'add_value',
      },
    ],
    before: (level) =>
      jumpVelocity(level) < 0.05
        ? 'prevented players from jumping'
        : 'prevented damage from falling and hardly changed how players jump',
    now: 'players would jump very high with it',
  },
  levitation: {
    modifiers: [
      {
        attribute: 'generic.gravity',
        id: '9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a03',
        change: (level) => gravityFor(levitationSpeed(level)) - 1,
        operation: 'add_multiplied_total',
      },
      {
        attribute: 'generic.safe_fall_distance',
        id: '9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a04',
        change: () => 1024,
        operation: 'add_value',
      },
    ],
    before: (level) =>
      level === 255
        ? 'held players in the air'
        : `${level > 240 ? 'let players sink' : 'pulled players down'} without damage`,
    now: 'it would throw players up',
    difference:
      'The speed is the same in the end, or a bit faster for the levels 252 to 254, but players who already move up or down reach it later than before.',
  },
  haste: {
    modifiers: [
      {
        attribute: 'player.block_break_speed',
        id: '9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a05',
        change: (level) => Math.max(0, 1 + 0.2 * understood(level)) - 1,
        operation: 'add_multiplied_total',
      },
      {
        // Servers calculate this part of the effect, so the level always increased it.
        attribute: 'generic.attack_speed',
        id: '9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a06',
        change: (level) => 0.1 * (level + 1),
        operation: 'add_multiplied_total',
      },
    ],
    before: (level) =>
      level > 250 ? 'slowed down how players dig' : 'prevented players from digging',
    now: 'players would dig very fast with it',
  },
};

/** Nobody notices this effect, which only changes some loot. It tells how long the others last. */
const TIMER = 'minecraft:unluck';
const tagOf = (effect: string) => `datapack_patcher.${effect}`;
const restoringFunction = (effect: string) => `restore_${effect}`;

export function convertStrongEffects(context: PatchContext): void {
  const converted = new Set<string>();
  updateCommands({
    title: '',
    commands: 'effect',
    update: (command, location) => {
      const effect = convertEffectCommand(command, location);
      if (effect) converted.add(effect);
    },
  }).apply(context);
  if (converted.size === 0) return;

  updateCommands({
    title: '',
    commands: 'effect',
    update: (command, location) => clearEffect(command, location, converted),
  }).apply(context);
  const effects = Object.keys(EFFECTS).filter((effect) => converted.has(effect));
  const writeFunction = (name: string, lines: string[]) =>
    context.writeText(
      `data/datapack_patcher/functions/${name}.mcfunction`,
      `${lines.join('\n')}\n`,
    );
  for (const effect of effects) {
    writeFunction(restoringFunction(effect), [
      ...removeModifiers(effect),
      `tag @s remove ${tagOf(effect)}`,
    ]);
  }
  writeFunction(
    'check_effects',
    effects.map(
      (effect) =>
        `execute as @a[tag=${tagOf(effect)},predicate=!datapack_patcher:has_changed_effect] run function datapack_patcher:${restoringFunction(effect)}`,
    ),
  );
  const hasTimer: DataObject = {
    condition: 'minecraft:entity_properties',
    entity: 'this',
    predicate: { effects: { [TIMER]: {} } },
  };
  context.writeJson('data/datapack_patcher/predicates/has_changed_effect.json', hasTimer);
  defineTag(context, 'function', 'minecraft:tick', ['datapack_patcher:check_effects']);
}

const removeModifiers = (effect: string) =>
  EFFECTS[effect]!.modifiers.map(
    ({ attribute, id }) => `attribute @s minecraft:${attribute} modifier remove ${id}`,
  );

/** Returns the name of the effect if the command gives players another one now. */
function convertEffectCommand(command: Command, location: CommandLocation): string | undefined {
  const [action, targets = '', effect = '', duration = '', level = '', hide = ''] = command.args;
  const amplifier = asNumber(new Literal(level)) ?? 0;
  const name = effect.replace(/^minecraft:/, '');
  const strong = Object.hasOwn(EFFECTS, name) ? EFFECTS[name] : undefined;
  if (!strong || action !== 'give' || amplifier <= 127 || !canSelectPlayers(targets)) {
    return undefined;
  }
  const original = `effect ${['give @s', effect, duration, level, hide].join(' ').trim()}`;
  const changes = strong.modifiers.map(({ attribute, id, change, operation }) => ({
    value: Number(change(amplifier).toFixed(4)),
    command: `attribute @s minecraft:${attribute} modifier add ${id} "${tagOf(name)}"`,
    operation,
  }));
  const id = location.createFunction([
    `# Until 1.20.4, this level of ${name} ${strong.before(amplifier)}. Other entities still get the effect.`,
    `execute unless entity @s[type=minecraft:player] run return run ${original}`,
    ['effect give @s', TIMER, duration, 0, hide].join(' ').trim(),
    `tag @s add ${tagOf(name)}`,
    ...removeModifiers(name),
    ...changes.flatMap(({ value, command, operation }) =>
      value === 0 ? [] : [`${command} ${value} ${operation}`],
    ),
  ]);
  runFor(targets, id, command);
  location.report.warning(
    `Until 1.20.4, level ${amplifier} of \`${name}\` ${strong.before(amplifier)}. Now ${strong.now}, so attributes replace it for the same time. Meanwhile, players have the effect \`unluck\` instead of \`${name}\`.${strong.difference ? ` ${strong.difference}` : ''}`,
  );
  return name;
}

function clearEffect(
  command: Command,
  { createFunction }: CommandLocation,
  converted: ReadonlySet<string>,
): void {
  const [action, targets = '@s', effect = ''] = command.args;
  const name = effect.replace(/^minecraft:/, '');
  if (action !== 'clear' || !converted.has(name) || !canSelectPlayers(targets)) return;
  const others = [...converted].filter((other) => other !== name);
  const id = createFunction([
    `execute unless entity @s[tag=${tagOf(name)}] run return run effect clear @s minecraft:${name}`,
    `function datapack_patcher:${restoringFunction(name)}`,
    // The remaining effects still need it.
    ...others.map((other) => `execute if entity @s[tag=${tagOf(other)}] run return 1`),
    `effect clear @s ${TIMER}`,
  ]);
  runFor(targets, id, command);
}

function canSelectPlayers(targets: string): boolean {
  const types = parseSelector(targets)?.options.filter(({ name }) => name === 'type') ?? [];
  return types.every(({ isNegated, value }) =>
    isSameId(value, 'player') ? !isNegated : isNegated || value.startsWith('#'),
  );
}

function runFor(targets: string, id: string, command: Command): void {
  const [name, ...args] = [
    ...(targets === '@s' ? [] : ['execute', 'as', targets, 'run']),
    'function',
    id,
  ];
  command.name = name!;
  command.args = args;
}
