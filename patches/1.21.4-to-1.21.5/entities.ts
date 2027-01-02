import {
  asNumber,
  type Change,
  type Command,
  type CommandLocation,
  type DataObject,
  type DataValue,
  entity,
  isObject,
  isSameId,
  isTrue,
  Literal,
  reference,
  replaceProperties,
  type,
  type Usage,
  withoutDefaultNamespace,
} from '#patch-api';
import { isComplete, isNew } from './usage.ts';

/** Positions that used to have one field per axis. */
const POSITIONS: [owner: string, fields: [string, string, string], name: string][] = [
  ['BlockAttachedEntity', ['TileX', 'TileY', 'TileZ'], 'block_pos'],
  ['LivingEntity', ['SleepingX', 'SleepingY', 'SleepingZ'], 'sleeping_pos'],
  ['Turtle', ['HomePosX', 'HomePosY', 'HomePosZ'], 'home_pos'],
  ['Vex', ['BoundX', 'BoundY', 'BoundZ'], 'bound_pos'],
  ['Phantom', ['AX', 'AY', 'AZ'], 'anchor_pos'],
];

/** Vectors that are now ignored unless they are complete, with their length. */
const VECTORS: Record<string, number> = { Motion: 3, Pos: 3, Rotation: 2 };

const RESPAWN_FIELDS = {
  SpawnAngle: 'angle',
  SpawnDimension: 'dimension',
  SpawnForced: 'forced',
};

/** Entities by their default health, measured on the official server of 1.21.4. */
const DEFAULT_HEALTH: Record<number, string> = {
  1: 'creaking',
  3: 'cod pufferfish rabbit salmon tropical_fish',
  4: 'chicken snow_golem',
  6: 'bat parrot tadpole',
  8: 'endermite sheep silverfish wolf',
  10: 'bee cat cow dolphin fox frog ghast glow_squid goat mooshroom ocelot pig squid',
  12: 'armadillo cave_spider',
  14: 'axolotl sniffer vex',
  15: 'skeleton_horse zombie_horse',
  16: 'bogged piglin spider',
  20: 'allay armor_stand blaze creeper drowned husk panda phantom skeleton stray strider villager wandering_trader wither_skeleton zombie zombie_villager zombified_piglin',
  24: 'evoker pillager vindicator',
  26: 'witch',
  30: 'breeze guardian polar_bear shulker turtle',
  32: 'camel illusioner',
  40: 'enderman hoglin zoglin',
  50: 'piglin_brute',
  80: 'elder_guardian',
  100: 'giant iron_golem ravager',
};

export const ENTITY_CHANGES: Change[] = [
  {
    title: 'The entity type `potion` was split into `splash_potion` and `lingering_potion`',
    at: reference('entity_type'),
    becomes: { potion: { ids: ['minecraft:splash_potion', 'minecraft:lingering_potion'] } },
  },
  {
    title: 'The item of a thrown potion tells its entity type',
    at: entity('potion'),
    update: (potion, { isPattern }) => {
      const item = isObject(potion.Item) ? potion.Item.id : undefined;
      if (isPattern && typeof item !== 'string') return;
      if (!isSameId(potion.id, 'potion')) return;
      potion.id = `minecraft:${isSameId(item, 'lingering_potion') ? 'lingering' : 'splash'}_potion`;
    },
    mentions: ['potion'],
  },
  {
    title: '`FallDistance` is called `fall_distance`',
    at: type('EntityBase'),
    rename: { FallDistance: 'fall_distance' },
  },
  { title: '`HasEgg` is called `has_egg`', at: type('Turtle'), rename: { HasEgg: 'has_egg' } },
  {
    title: '`LifeTicks` is called `life_ticks`',
    at: type('Vex'),
    rename: { LifeTicks: 'life_ticks' },
  },
  { title: '`Size` of phantoms is called `size`', at: type('Phantom'), rename: { Size: 'size' } },
  ...POSITIONS.map(
    ([owner, fields, name]): Change => ({
      title: `The position in \`${fields[0]}\`, \`${fields[1]}\` and \`${fields[2]}\` is called \`${name}\``,
      at: type(owner),
      update: (entity, usage) => joinPosition(entity, fields, name, usage),
      mentions: fields,
    }),
  ),
  {
    title: 'The spawn point of players is combined in `respawn`',
    at: entity('player'),
    update: combineRespawn,
    mentions: ['SpawnX', 'SpawnY', 'SpawnZ', ...Object.keys(RESPAWN_FIELDS)],
  },
  {
    title: '`enteredNetherPosition` of players is called `entered_nether_pos`',
    at: entity('player'),
    update: ({ enteredNetherPosition }, { report }) => {
      if (enteredNetherPosition === undefined) return;
      report.unsupported(
        '`enteredNetherPosition` was replaced by the list `entered_nether_pos`. Change this test.',
      );
    },
    paths: {
      enteredNetherPosition: { path: 'entered_nether_pos' },
      'enteredNetherPosition.x': { path: 'entered_nether_pos[0]' },
      'enteredNetherPosition.y': { path: 'entered_nether_pos[1]' },
      'enteredNetherPosition.z': { path: 'entered_nether_pos[2]' },
    },
    mentions: ['enteredNetherPosition'],
  },
  {
    title: 'Allays have no `CanDuplicate`, because `DuplicationCooldown` tells the same',
    at: entity('allay'),
    update: replaceCanDuplicate,
    mentions: ['CanDuplicate'],
  },
  {
    title: 'Turtles and dolphins no longer store where they swim to',
    at: [type('Turtle'), type('Dolphin')],
    update: removeTravelTarget,
    mentions: ['Travel', 'Treasure'].flatMap((name) =>
      ['X', 'Y', 'Z'].map((axis) => `${name}Pos${axis}`),
    ),
  },
  {
    title: 'The custom block of a minecart is displayed if `DisplayState` exists',
    at: type('Minecart'),
    update: replaceCustomDisplay,
    mentions: ['CustomDisplayTile'],
  },
  {
    title: 'Vectors such as `Motion` need all of their components',
    at: type('EntityBase'),
    update: completeVectors,
    mentions: Object.keys(VECTORS),
  },
  {
    title: 'Entities with a custom maximum health keep the default health of their type',
    at: type('LivingEntity'),
    update: keepDefaultHealth,
    mentions: ['max_health'],
  },
  {
    title: 'Area effect clouds without `Duration` still disappear immediately',
    at: entity('area_effect_cloud'),
    update: keepCloudDefaults,
    mentions: ['area_effect_cloud'],
  },
  {
    title: 'Goats that are created with other data still have no horns by default',
    at: entity('goat'),
    update: (goat, usage) => {
      if (!isNew(goat, 'goat', usage) || Object.keys(goat).length < 2) return;
      goat.HasLeftHorn ??= false;
      goat.HasRightHorn ??= false;
    },
    mentions: ['goat'],
  },
  {
    title: 'Piglins that are created with other data still pick up nothing by default',
    at: [entity('piglin'), entity('piglin_brute')],
    update: (piglin, usage) => {
      const isPiglin = ['piglin', 'piglin_brute'].some((type) => isNew(piglin, type, usage));
      if (isPiglin && Object.keys(piglin).length > 1) piglin.CanPickUpLoot ??= false;
    },
    mentions: ['piglin', 'piglin_brute'],
  },
  {
    title: 'Wind charges still do not accelerate by default',
    at: [entity('wind_charge'), entity('breeze_wind_charge')],
    update: (charge, usage) => {
      const isCharge = ['wind_charge', 'breeze_wind_charge'].some((type) =>
        isNew(charge, type, usage),
      );
      if (isCharge && usage.command !== 'execute') {
        charge.acceleration_power ??= usage.isFile ? 0 : new Literal('0.0d');
      }
    },
    mentions: ['wind_charge', 'breeze_wind_charge'],
  },
  {
    title: 'Spawners that are created with data still start immediately by default',
    at: [type('Spawner'), type('SpawnerMinecart')],
    update: (spawner, usage) => {
      // Structures and items add to data that already has a delay.
      const isPlaced = /^(?:summon|setblock|fill)$/.test(usage.command ?? '');
      if (isComplete(usage) && isPlaced) spawner.Delay ??= new Literal('0s');
    },
    mentions: ['SpawnData', 'SpawnPotentials'],
  },
];

function joinPosition(
  entity: DataObject,
  fields: [string, string, string],
  name: string,
  usage: Usage,
): void {
  const present = fields.filter((field) => entity[field] !== undefined);
  if (present.length === 0) return;
  // Examples with a single coordinate tell its new path.
  const fallback = usage.isExample ? '0' : undefined;
  const coordinates = fields.map((field) => coordinate(entity[field]) ?? fallback);
  if (coordinates.includes(undefined)) {
    const canChangeEach =
      usage.isPartial &&
      present.every((field) =>
        usage.runFirst?.(
          `data modify entity @s ${name}[${fields.indexOf(field)}] set value ${coordinate(entity[field])}`,
        ),
      );
    if (canChangeEach) for (const field of present) delete entity[field];
    else {
      usage.report.unsupported(
        `The fields ${fields.map((field) => `\`${field}\``).join(', ')} were replaced by \`${name}:[I;x,y,z]\`, which requires all three coordinates.`,
      );
    }
    return;
  }
  const position = usage.isFile
    ? coordinates.map(Number)
    : new Literal(`[I;${coordinates.join(',')}]`);
  replaceProperties(
    entity,
    Object.entries(entity).flatMap(([key, value]): [string, DataValue | undefined][] => {
      if (key === present[0]) return [[name, position]];
      return present.includes(key) ? [] : [[key, value]];
    }),
  );
}

/** The text of an integer, which can be a macro placeholder. */
function coordinate(value: DataValue | undefined): string | undefined {
  const number = asNumber(value);
  if (number !== undefined) return String(Math.floor(number));
  return value instanceof Literal ? value.text : undefined;
}

/** Players cannot be changed with commands, so this only concerns tests and paths. */
function combineRespawn(player: DataObject, usage: Usage): void {
  const respawn: DataObject = {};
  const { SpawnX, SpawnY, SpawnZ } = player;
  const position: DataObject = Object.fromEntries(
    Object.entries({ SpawnX, SpawnY, SpawnZ }).filter(([, value]) => value !== undefined),
  );
  if (Object.keys(position).length > 0) {
    joinPosition(position, ['SpawnX', 'SpawnY', 'SpawnZ'], 'pos', usage);
    if (position.pos === undefined) return;
    respawn.pos = position.pos;
  }
  for (const [from, to] of Object.entries(RESPAWN_FIELDS)) {
    if (player[from] !== undefined) respawn[to] = player[from];
  }
  if (Object.keys(respawn).length === 0) return;
  const old = ['SpawnX', 'SpawnY', 'SpawnZ', ...Object.keys(RESPAWN_FIELDS)];
  for (const field of old) delete player[field];
  player.respawn = respawn;
}

function replaceCanDuplicate(allay: DataObject, { isPattern, report }: Usage): void {
  const { CanDuplicate } = allay;
  if (CanDuplicate === undefined) return;
  if (isPattern) {
    if (!isTrue(CanDuplicate)) {
      report.unsupported(
        '`CanDuplicate` was removed. An allay can duplicate itself if its `DuplicationCooldown` is `0L`. Use this test with the opposite condition.',
      );
      return;
    }
    allay.DuplicationCooldown ??= new Literal('0L');
  }
  // Otherwise, the game already ignored this field and looked at the cooldown.
  delete allay.CanDuplicate;
}

function removeTravelTarget(animal: DataObject, { isPattern, isExample, report }: Usage): void {
  for (const field of Object.keys(animal)) {
    if (!/^(?:Travel|Treasure)Pos[XYZ]$/.test(field)) continue;
    if (isPattern || isExample) {
      report.unsupported(
        `\`${field}\` was removed, because the game no longer stores where the animal swims to. Test for something else.`,
      );
      return;
    }
    delete animal[field];
  }
}

function replaceCustomDisplay(minecart: DataObject, usage: Usage): void {
  const { CustomDisplayTile } = minecart;
  if (CustomDisplayTile === undefined) return;
  const isDisplayed = isTrue(CustomDisplayTile);
  const removes = !isDisplayed && usage.isPartial && !usage.isExample;
  const isLost =
    usage.isExample ||
    (usage.isPattern && !isDisplayed) ||
    (removes && !usage.runFirst?.('data remove entity @s DisplayState'));
  if (isLost) {
    usage.report.unsupported(
      '`CustomDisplayTile` was removed. The custom block of a minecart is displayed if `DisplayState` exists. Use `/data remove entity ... DisplayState` to hide it.',
    );
    return;
  }
  delete minecart.CustomDisplayTile;
  if (usage.isPattern) minecart.DisplayState ??= {};
  else if (!isDisplayed) {
    delete minecart.DisplayState;
    delete minecart.DisplayOffset;
  }
}

function completeVectors(entity: DataObject, { isPattern, isExample, isFile }: Usage): void {
  if (isPattern || isExample) return;
  for (const [field, length] of Object.entries(VECTORS)) {
    const vector = entity[field];
    if (!Array.isArray(vector) || vector.length === 0) continue;
    while (vector.length < length) {
      vector.push(isFile ? 0 : new Literal(field === 'Rotation' ? '0.0f' : '0.0d'));
    }
  }
}

/** New entities without `Health` used to have the default of their type, and now the maximum. */
function keepDefaultHealth(entity: DataObject, usage: Usage): void {
  const { attributes, Health, id } = entity;
  if (!isComplete(usage) || Health !== undefined || !Array.isArray(attributes)) return;
  const attribute = attributes.find(
    (entry): entry is DataObject => isObject(entry) && isSameId(entry.id, 'max_health'),
  );
  if (!attribute) return;
  const type = typeof id === 'string' ? withoutDefaultNamespace(id) : '';
  const known = Object.entries(DEFAULT_HEALTH).find(([, types]) => types.split(' ').includes(type));
  const maximum = asNumber(attribute.base);
  if (!known || maximum === undefined) {
    usage.report.warning(
      'Entities without `Health` now spawn with their maximum health instead of the default health of their type. Add `Health` if this is not intended.',
    );
    return;
  }
  const health = known[0];
  if (maximum <= Number(health)) return;
  entity.Health = usage.isFile ? Number(health) : new Literal(`${health}.0f`);
}

/**
 * Clouds without these fields used to be invisible, start immediately, and disappear in the first
 * tick. The new defaults create a visible cloud that never disappears. Clouds without a potion were
 * white and are black now.
 */
function keepCloudDefaults(cloud: DataObject, usage: Usage): void {
  if (!isNew(cloud, 'area_effect_cloud', usage)) return;
  // `execute summon` creates it without data, see `keepDefaultsOfSummonedClouds`.
  if (usage.command === 'execute' && usage.parents.length === 0) return;
  const isVisible = (asNumber(cloud.Radius) ?? 0) > 0;
  if (isVisible && cloud.Particle === undefined && cloud.potion_contents === undefined) {
    cloud.potion_contents = { custom_color: 0xffffff };
  }
  cloud.Duration ??= 0;
  cloud.Radius ??= usage.isFile ? 0 : new Literal('0.0f');
  cloud.WaitTime ??= 0;
  if (cloud.potion_contents !== undefined) cloud.ReapplicationDelay ??= 0;
}

/** `execute summon` cannot set data, so a function does it before the original command. */
export function keepDefaultsOfSummonedClouds(
  { name, args }: Command,
  { createFunction, report }: CommandLocation,
  next?: Command,
): void {
  const index = args.findIndex(
    (argument, position) =>
      argument === 'summon' && isSameId(args[position + 1], 'area_effect_cloud'),
  );
  if (name !== 'execute' || index === -1 || !next) return;
  // Only the next command is known here, but this one runs another one.
  if (next.args.includes('run')) {
    report.unsupported(
      'An `area_effect_cloud` without `Duration` used to disappear immediately, but now it never does. Use a single `execute` in this command, or summon a `marker` and remove it with `/kill`.',
    );
    return;
  }
  const others = args.slice(index + 2);
  const command = `${others.length > 1 ? `execute ${others.join(' ')} ` : ''}${next}`;
  const call = createFunction([
    '# Clouds without these fields used to be invisible and to disappear in the first tick.',
    'data merge entity @s {Duration:0,Radius:0.0f,WaitTime:0,ReapplicationDelay:0}',
    `return run ${command}`,
  ]);
  args.splice(index + 2, others.length, 'run');
  next.name = 'function';
  next.args = [call];
}
