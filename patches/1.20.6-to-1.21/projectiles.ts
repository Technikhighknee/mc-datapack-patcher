import {
  asNumber,
  type Change,
  type DataObject,
  type DataValue,
  isTrue,
  Literal,
  type,
  type Usage,
} from '#patch-api';

const POWER_ADVICE =
  'The projectile field `power` (a vector) was replaced by the number `acceleration_power`. Projectiles now accelerate in the direction of `Motion`.';
const CROSSBOW_ADVICE =
  'The projectile field `ShotFromCrossbow` was removed. Use `weapon`, which contains the crossbow: `{weapon:{id:"minecraft:crossbow"}}`.';

/** Enough for a direction, but too slow to move the projectile. */
const DIRECTION_LENGTH = 0.001;

export const PROJECTILE_CHANGES: Change[] = [
  {
    title: 'Fireballs accelerate in the direction of their motion with `acceleration_power`',
    at: type('AcceleratingProjectileBase'),
    update: convertPower,
    replaced: { power: POWER_ADVICE },
    mentions: ['power'],
  },
  {
    title: 'Arrows know the `weapon` instead of `ShotFromCrossbow`',
    at: type('ArrowBase'),
    update: convertCrossbow,
    replaced: { ShotFromCrossbow: CROSSBOW_ADVICE },
    mentions: ['ShotFromCrossbow'],
  },
];

function convertPower(projectile: DataObject, { report, isPattern, isPartial }: Usage): void {
  const power = toVector(projectile.power);
  if (projectile.power === undefined) return;
  const length = power && Math.hypot(...power);
  const motion = projectile.Motion === undefined ? [0, 0, 0] : toVector(projectile.Motion);
  const isMoving = motion === undefined || motion.some((part) => part !== 0);
  // Existing projectiles already have a motion, which the command may not tell.
  const isUnknown = isPartial && projectile.Motion === undefined;
  if (length === undefined || isPattern || (isUnknown && length > 0)) {
    report.unsupported(POWER_ADVICE);
    return;
  }
  delete projectile.power;
  projectile.acceleration_power = new Literal(`${round(length)}d`);
  if (length === 0) return;
  if (!isMoving) {
    projectile.Motion = power!.map(
      (part) => new Literal(`${round((part / length) * DIRECTION_LENGTH)}d`),
    );
  } else if (!motion || !isParallel(motion, power!)) {
    report.warning(
      'This projectile used to accelerate in another direction than it moves. It now keeps the direction of `Motion`.',
    );
  }
}

function toVector(value: DataValue | undefined): number[] | undefined {
  if (!Array.isArray(value) || value.length !== 3) return undefined;
  const numbers = value.map(asNumber);
  return numbers.includes(undefined) ? undefined : (numbers as number[]);
}

function isParallel(left: number[], right: number[]): boolean {
  const product = left.reduce((sum, part, index) => sum + part * right[index]!, 0);
  return product > 0.999 * Math.hypot(...left) * Math.hypot(...right);
}

const round = (value: number) => Number(value.toPrecision(7));

/** Entities that stored whether a crossbow shot them. */
const ARROWS = ['minecraft:arrow', 'minecraft:spectral_arrow', 'minecraft:trident'];

function convertCrossbow(arrow: DataObject, { isPattern, checkInstead, report }: Usage): void {
  const value = arrow.ShotFromCrossbow;
  if (value === undefined) return;
  const isShot = isTrue(value);
  if (asNumber(value) === undefined && typeof value !== 'boolean') {
    report.unsupported(CROSSBOW_ADVICE);
    return;
  }
  if (isPattern && !isShot) {
    // Comparing data cannot tell that something is missing, but a predicate can.
    if (checkInstead) {
      delete arrow.ShotFromCrossbow;
      const isArrow = (predicate: DataObject) => ({
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: { type: ARROWS, ...predicate },
      });
      checkInstead({
        condition: 'minecraft:all_of',
        terms: [
          isArrow({}),
          {
            condition: 'minecraft:inverted',
            term: isArrow({ nbt: '{weapon:{id:"minecraft:crossbow"}}' }),
          },
        ],
      });
      return;
    }
    report.unsupported(CROSSBOW_ADVICE);
    return;
  }
  delete arrow.ShotFromCrossbow;
  if (!isShot) return;
  arrow.weapon = { id: 'minecraft:crossbow', ...(isPattern ? {} : { count: 1 }) };
}
