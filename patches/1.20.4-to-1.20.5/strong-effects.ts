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
const ADVICE: Record<string, string> = {
  levitation:
    'Levels of `levitation` above 127 held players in the air or pulled them down, and now throw them up. Change the attribute `generic.gravity` of the players instead.',
  haste:
    'Levels of `haste` above 127 prevented players from digging, and now make them dig very fast. Change the attribute `player.block_break_speed` of the players instead.',
};

/** Nobody notices this effect, which only changes some loot. It tells how long the others last. */
const TIMER = 'minecraft:unluck';
const TAG = 'datapack_patcher.jump_boost';
const RESTORE = 'datapack_patcher:restore_jumping';

const JUMP_STRENGTH = 'minecraft:generic.jump_strength';
const SAFE_FALL_DISTANCE = 'minecraft:generic.safe_fall_distance';
const JUMP_ID = '9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a01';
const FALL_ID = '9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a02';

/** The velocity of a jump, and how much every level of `jump_boost` adds to it. */
const JUMP_VELOCITY = 0.42;
const VELOCITY_PER_LEVEL = 0.1;

const REMOVE_MODIFIERS = [
  `attribute @s ${JUMP_STRENGTH} modifier remove ${JUMP_ID}`,
  `attribute @s ${SAFE_FALL_DISTANCE} modifier remove ${FALL_ID}`,
];

export function convertStrongEffects(context: PatchContext): void {
  let changesJumps = false;
  updateCommands({
    title: '',
    commands: 'effect',
    update: (command, location) => {
      if (convertEffectCommand(command, location)) changesJumps = true;
    },
  }).apply(context);
  if (!changesJumps) return;

  updateCommands({ title: '', commands: 'effect', update: clearJumping }).apply(context);
  context.writeText(
    'data/datapack_patcher/functions/restore_jumping.mcfunction',
    `${[...REMOVE_MODIFIERS, `tag @s remove ${TAG}`].join('\n')}\n`,
  );
  context.writeText(
    'data/datapack_patcher/functions/check_jumping.mcfunction',
    `execute as @a[tag=${TAG},predicate=!datapack_patcher:cannot_jump] run function ${RESTORE}\n`,
  );
  const hasTimer: DataObject = {
    condition: 'minecraft:entity_properties',
    entity: 'this',
    predicate: { effects: { [TIMER]: {} } },
  };
  context.writeJson('data/datapack_patcher/predicates/cannot_jump.json', hasTimer);
  defineTag(context, 'function', 'minecraft:tick', ['datapack_patcher:check_jumping']);
}

/** Returns whether the command changes how players jump. */
function convertEffectCommand(command: Command, location: CommandLocation): boolean {
  const [action, targets = '', effect = '', duration = '', level = '', hide = ''] = command.args;
  const amplifier = asNumber(new Literal(level)) ?? 0;
  if (action !== 'give' || amplifier <= 127 || !canSelectPlayers(targets)) return false;
  const name = effect.replace(/^minecraft:/, '');
  const advice = ADVICE[name];
  if (advice) location.report.unsupported(advice);
  if (name !== 'jump_boost') return false;

  // What clients calculated with. Levels of -5 and less prevented jumps.
  const signed = amplifier - 256;
  const velocity = Math.max(0, JUMP_VELOCITY + VELOCITY_PER_LEVEL * (signed + 1));
  const change = Number((velocity / JUMP_VELOCITY - 1).toFixed(4));
  const timer = ['effect give @s', TIMER, duration, 0, hide].join(' ').trim();
  const id = location.createFunction([
    '# Until 1.20.4, this level of jump_boost weakened the jumps of players. Other entities jumped higher.',
    `execute unless entity @s[type=minecraft:player] run return run effect ${['give @s', effect, duration, level, hide].join(' ').trim()}`,
    timer,
    `tag @s add ${TAG}`,
    ...REMOVE_MODIFIERS,
    ...(change < 0
      ? [
          `attribute @s ${JUMP_STRENGTH} modifier add ${JUMP_ID} "${TAG}" ${change} add_multiplied_total`,
        ]
      : []),
    `attribute @s ${SAFE_FALL_DISTANCE} modifier add ${FALL_ID} "${TAG}" ${amplifier + 1} add_value`,
  ]);
  runFor(targets, id, command);
  const before =
    velocity < 0.05
      ? 'prevented players from jumping'
      : 'prevented damage from falling and hardly changed how players jump';
  location.report.warning(
    `Until 1.20.4, level ${amplifier} of \`jump_boost\` ${before}. Now players would jump very high with it, so attributes replace it for the same time. Meanwhile, players have the effect \`unluck\` instead of \`jump_boost\`.`,
  );
  return true;
}

function clearJumping(command: Command, { createFunction }: CommandLocation): void {
  const [action, targets = '@s', effect] = command.args;
  if (action !== 'clear' || !isSameId(effect, 'jump_boost') || !canSelectPlayers(targets)) return;
  const id = createFunction([
    `execute if entity @s[tag=${TAG}] run effect clear @s ${TIMER}`,
    `execute if entity @s[tag=${TAG}] run return run function ${RESTORE}`,
    'return run effect clear @s minecraft:jump_boost',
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
