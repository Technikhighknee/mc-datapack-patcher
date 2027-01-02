import {
  asNumber,
  type Change,
  defineTag,
  Literal,
  type PatchContext,
  redirectEntityWrites,
  type,
} from '#patch-api';

const ANGER_TIME_ADVICE =
  'The entity field `AngerTime` was removed. Use `anger_end_time`, which holds the game time at which the anger ends and is -1 for calm mobs.';

export const ENTITY_ANGER: Change[] = [
  {
    title: 'Mobs store the target of their anger in `angry_at`',
    at: type('NeutralMob'),
    rename: { AngryAt: 'angry_at' },
  },
  {
    title: 'Mobs store when their anger ends instead of how long it lasts',
    at: type('NeutralMob'),
    replaced: { AngerTime: ANGER_TIME_ADVICE },
    mentions: ['AngerTime'],
    update: (mob, { report, command, isPattern }) => {
      // `/summon` still understands the old field, but existing entities no longer have it.
      if (mob.AngerTime === undefined || command === 'summon') return;
      if (isPattern && asNumber(mob.AngerTime) === 0) {
        delete mob.AngerTime;
        mob.anger_end_time = new Literal('-1L');
      } else report.unsupported(ANGER_TIME_ADVICE);
    },
  },
];

/*
 * The remaining time became the game time at which the anger ends, which commands have to
 * calculate. The game only resets it to -1 if the mob has a target, so a mob that a datapack made
 * angry would never count as calm again.
 */
const STORAGE = 'datapack_patcher:anger';
const DIRECTORY = 'data/datapack_patcher/function/anger';
const OBJECTIVE = 'datapack_patcher.math';
const TAG = 'datapack_patcher.angry';

const HELPERS: Record<string, string[]> = {
  start: [
    `# Makes the mob \`@s\` angry for the number of ticks in the storage \`${STORAGE}\`.`,
    `execute unless data storage ${STORAGE} AngerTime run return fail`,
    `scoreboard objectives add ${OBJECTIVE} dummy`,
    `execute store result score #end ${OBJECTIVE} run data get storage ${STORAGE} AngerTime`,
    `execute if score #end ${OBJECTIVE} matches ..0 run return run data modify entity @s anger_end_time set value -1L`,
    `execute store result score #now ${OBJECTIVE} run time query gametime`,
    `scoreboard players operation #end ${OBJECTIVE} += #now ${OBJECTIVE}`,
    `execute store result entity @s anger_end_time long 1 run scoreboard players get #end ${OBJECTIVE}`,
    `tag @s add ${TAG}`,
  ],
  tick: [
    `execute store result score #now ${OBJECTIVE} run time query gametime`,
    `execute as @e[tag=${TAG}] run function datapack_patcher:anger/check`,
  ],
  check: [
    `execute store result score #end ${OBJECTIVE} run data get entity @s anger_end_time`,
    `execute if score #end ${OBJECTIVE} > #now ${OBJECTIVE} run return 0`,
    'data modify entity @s anger_end_time set value -1L',
    `tag @s remove ${TAG}`,
  ],
};

export function convertAngerCommands(context: PatchContext): void {
  const isUsed = redirectEntityWrites(context, {
    property: 'AngerTime',
    storage: STORAGE,
    handler: 'datapack_patcher:anger/start',
  });
  if (!isUsed) return;
  for (const [name, lines] of Object.entries(HELPERS)) {
    context.writeText(`${DIRECTORY}/${name}.mcfunction`, `${lines.join('\n')}\n`);
  }
  defineTag(context, 'function', 'minecraft:tick', ['datapack_patcher:anger/tick']);
}
