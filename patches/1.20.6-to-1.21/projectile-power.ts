import { asNumber, type PatchContext, redirectEntityWrites } from '#patch-api';

/*
 * Until 1.20.6, projectiles such as fireballs accelerated by the vector `power`, whose numbers
 * datapacks usually calculate one after the other. Since 1.21, `acceleration_power` only tells how
 * strong the acceleration is, and the direction is that of `Motion`. Generated functions collect
 * the vector in a storage and then give the projectile its length and its direction.
 */
const STORAGE = 'datapack_patcher:projectile';
const DIRECTORY = 'data/datapack_patcher/function/projectile';
const OBJECTIVE = 'datapack_patcher.math';

const NEW_DIRECTION =
  'Projectiles only accelerate in the direction of `Motion` now, so a generated function turns this one to the direction of its former `power` and keeps its speed. If it moved in another direction, it turns at once and no longer gradually.';

export function convertPowerCommands(context: PatchContext): void {
  const isUsed = redirectEntityWrites(context, {
    property: 'power',
    length: 3,
    storage: STORAGE,
    handler: 'datapack_patcher:projectile/apply_power',
    // Without an acceleration, no direction is necessary, and `Motion` already tells it.
    convertsMerge: (power, { Motion }) =>
      Motion === undefined &&
      Array.isArray(power) &&
      power.length === 3 &&
      power.some((part) => asNumber(part) !== 0),
    onConverted: ({ report }) => report.warning(NEW_DIRECTION),
  });
  if (!isUsed) return;
  for (const [name, lines] of Object.entries(HELPERS)) {
    context.writeText(`${DIRECTORY}/${name}.mcfunction`, `${lines.join('\n')}\n`);
  }
}

const score = (name: string) => `#${name} ${OBJECTIVE}`;
const operation = (left: string, operator: string, right: string) =>
  `scoreboard players operation ${score(left)} ${operator} ${score(right)}`;
const set = (name: string, value: number) => `scoreboard players set ${score(name)} ${value}`;
const AXES = ['x', 'y', 'z'] as const;

function readComponents(scale: number): string[] {
  return [
    ...AXES.map(
      (axis, index) =>
        `execute store result score ${score(axis)} run data get storage ${STORAGE} vector[${index}] ${scale}`,
    ),
    // The largest absolute value.
    operation('min', '=', 'x'),
    operation('min', '<', 'y'),
    operation('min', '<', 'z'),
    set('factor', -1),
    operation('min', '*=', 'factor'),
    operation('length', '=', 'x'),
    operation('length', '>', 'y'),
    operation('length', '>', 'z'),
    operation('length', '>', 'min'),
  ];
}

const HELPERS: Record<string, string[]> = {
  apply_power: [
    `# Gives the projectile \`@s\` the acceleration in the storage \`${STORAGE}\`.`,
    `execute unless data storage ${STORAGE} power[2] run return fail`,
    `scoreboard objectives add ${OBJECTIVE} dummy`,
    `data modify storage ${STORAGE} vector set from entity @s Motion`,
    `execute store result score ${score('speed')} run function datapack_patcher:projectile/measure`,
    `data modify storage ${STORAGE} vector set from storage ${STORAGE} power`,
    `execute store result score ${score('power')} run function datapack_patcher:projectile/measure`,
    `execute store result entity @s acceleration_power double 0.0001 run scoreboard players get ${score('power')}`,
    `execute if score ${score('power')} matches 0 run return 1`,
    '# A projectile that does not move needs a direction, but hardly any speed.',
    `execute if score ${score('speed')} matches ..9 run ${set('speed', 10)}`,
    `execute if score ${score('speed')} matches 200000.. run ${set('speed', 200000)}`,
    set('factor', 10000),
    operation('speed', '*=', 'factor'),
    operation('speed', '/=', 'power'),
    `execute store result storage ${STORAGE} ratio.value double 0.00000001 run scoreboard players get ${score('speed')}`,
    `function datapack_patcher:projectile/set_motion with storage ${STORAGE} ratio`,
  ],
  set_motion: AXES.map(
    (_, index) =>
      `$execute store result entity @s Motion[${index}] double $(value) run data get storage ${STORAGE} power[${index}] 10000`,
  ),
  measure: [
    '# Returns the length of `vector` multiplied by 10000. Scores can only store numbers up to 2147483647.',
    ...readComponents(10000),
    `execute if score ${score('length')} matches ..26000 run return run function datapack_patcher:projectile/calculate_length`,
    ...readComponents(100),
    `execute store result score ${score('length')} run function datapack_patcher:projectile/calculate_length`,
    set('factor', 100),
    `return run ${operation('length', '*=', 'factor')}`,
  ],
  calculate_length: [
    '# The square root with the method of Newton, which starts with the largest number.',
    ...AXES.map((axis) => operation(axis, '*=', axis)),
    operation('x', '+=', 'y'),
    operation('x', '+=', 'z'),
    `execute if score ${score('x')} matches 0 run return 0`,
    set('factor', 2),
    ...Array.from({ length: 4 }).flatMap(() => [
      operation('y', '=', 'x'),
      operation('y', '/=', 'length'),
      operation('length', '+=', 'y'),
      operation('length', '/=', 'factor'),
    ]),
    `return run scoreboard players get ${score('length')}`,
  ],
};
