import {
  asNumber,
  type Change,
  type DataObject,
  entity,
  isObject,
  Literal,
  type,
  type Usage,
  type ValueChange,
} from '#patch-api';
import { convertEffect, convertPotionContents } from './effects.ts';
import { BANNER_PATTERNS, DYE_COLORS } from './identifiers.ts';
import { convertProfile } from './item-tag.ts';
import { convertParticle } from './particles.ts';
import { convertPosition } from './positions.ts';

/** The inventory slots of the saddle and the armor, which used to precede the chest. */
const HORSE_EQUIPMENT_SLOTS = 2;

const POSITION: ValueChange = {
  convert: convertPosition,
  isStructure: true,
  advice:
    'Block positions are now arrays such as `[I;1,2,3]` instead of `{X:1,Y:2,Z:3}`. Adapt everything that uses this value.',
};

const PROFILE: ValueChange = {
  convert: (owner) => convertProfile(owner),
  isStructure: true,
  advice:
    'Player heads now store `profile` with `name`, `id` and `properties` instead of `SkullOwner`. Adapt everything that uses this value.',
};

const PARTICLE: ValueChange = {
  convert: (particle, usage) => {
    if (typeof particle !== 'string') return particle;
    // Area effect clouds use this particle in the color of their potion by default.
    if (!usage.isPattern && /^(minecraft:)?(ambient_)?entity_effect$/.test(particle)) {
      return undefined;
    }
    return convertParticle(particle, usage) ?? particle;
  },
  advice: 'Particles are now objects such as `{type:"minecraft:flame"}` instead of text.',
};

const BANNER_ADVICE =
  'Banners now store `patterns` with a `pattern` such as `minecraft:rhombus` and a `color` such as `light_blue`.';

export const ENTITY_CHANGES: Change[] = [
  position('MobBase', { Leash: 'leash' }),
  position('Bee', { HivePos: 'hive_pos', FlowerPos: 'flower_pos' }),
  position('Beehive', { FlowerPos: 'flower_pos' }),
  position('EndCrystal', { BeamTarget: 'beam_target' }),
  position('EndGateway', { ExitPortal: 'exit_portal' }),
  position('RaiderBase', { PatrolTarget: 'patrol_target' }),
  position('WanderingTrader', { WanderTarget: 'wander_target' }),
  {
    title: 'Horses and llamas wear the item in `body_armor_item`',
    at: [type('Horse'), type('Llama')],
    update: (horse, { isPattern }) => {
      if (isPattern || !('ArmorItem' in horse || 'DecorItem' in horse)) return;
      // Horses always dropped their armor, unlike other mobs with the new field.
      horse.body_armor_drop_chance = new Literal('2.0f');
    },
    mentions: ['ArmorItem', 'DecorItem'],
    rename: { ArmorItem: 'body_armor_item', DecorItem: 'body_armor_item' },
  },
  {
    title: 'The chest of donkeys, mules and llamas starts at slot 0 instead of 2',
    at: type('ChestedHorse'),
    update: shiftChestSlots,
    mentions: ['Items', 'Slot'],
  },
  {
    title: 'Trades without a second item do not have `buyB`',
    at: type('Recipe'),
    values: {
      buyB: {
        convert: (item, { isPattern }) =>
          !isPattern && isObject(item) && Object.keys(item).length === 0 ? undefined : item,
      },
    },
  },
  {
    title: 'Area effect clouds store their particle as an object',
    at: entity('area_effect_cloud'),
    values: { Particle: PARTICLE },
  },
  {
    title: 'Area effect clouds store their potion in `potion_contents`',
    at: entity('area_effect_cloud'),
    update: (cloud, usage) => {
      const { Potion: potion, Color: color, effects } = cloud;
      if (potion === undefined && color === undefined && effects === undefined) return;
      for (const key of ['Potion', 'Color', 'effects']) delete cloud[key];
      cloud.potion_contents = convertPotionContents({ potion, color, effects }, usage);
    },
    mentions: ['Potion', 'Color', 'effects'],
  },
  {
    title: 'Arrows take their potion from the item that is picked up',
    at: type('Arrow'),
    update: convertArrowPotion,
    mentions: ['Potion', 'custom_potion_effects', 'Color'],
  },
  {
    title: 'Status effects are stored without their default values',
    at: type('MobEffectInstance'),
    update: convertEffect,
    mentions: ['amplifier'],
  },
  {
    title: 'Player heads store their owner in `profile`',
    at: type('Skull'),
    values: { SkullOwner: PROFILE, ExtraType: PROFILE },
    rename: { SkullOwner: 'profile', ExtraType: 'profile' },
  },
  {
    title: 'Banners store `patterns`',
    at: [type('Banner'), type('Shield')],
    rename: { Patterns: 'patterns' },
  },
  {
    title: 'Banner patterns and their colors have names instead of codes',
    at: type('BannerPatternLayer'),
    values: {
      Pattern: {
        convert: (pattern) =>
          typeof pattern === 'string' ? (BANNER_PATTERNS[pattern] ?? pattern) : pattern,
        advice: BANNER_ADVICE,
      },
      Color: {
        convert: (color) => {
          const number = asNumber(color);
          return number === undefined ? color : (DYE_COLORS[number] ?? 'white');
        },
        advice: BANNER_ADVICE,
      },
    },
    rename: { Pattern: 'pattern', Color: 'color' },
  },
  {
    title: 'Beehives store their bees in `bees`',
    at: type('Beehive'),
    rename: { Bees: 'bees' },
  },
  {
    title: 'Bees in beehives have new property names',
    at: type('LegacyBee'),
    rename: {
      EntityData: 'entity_data',
      TicksInHive: 'ticks_in_hive',
      MinOccupationTicks: 'min_ticks_in_hive',
    },
    update: (bee, { isPattern }) => {
      // These were 0 if they were missing, and now they are necessary.
      if (isPattern) return;
      bee.TicksInHive ??= 0;
      bee.MinOccupationTicks ??= 0;
    },
  },
];

function position(name: string, rename: Record<string, string>): Change {
  const values = Object.fromEntries(Object.keys(rename).map((key) => [key, POSITION]));
  const names = Object.values(rename).map((key) => `\`${key}\``);
  return {
    title: `The position in ${names.join(' and ')} is an array`,
    at: type(name),
    values,
    rename,
  };
}

function shiftChestSlots(entity: DataObject): void {
  if (!Array.isArray(entity.Items)) return;
  const slots = entity.Items.map((item) => (isObject(item) ? asNumber(item.Slot) : undefined));
  // Any other number belongs to another container.
  if (slots.some((slot) => slot !== undefined && (slot < 2 || slot > 16))) return;
  for (const [index, slot] of slots.entries()) {
    if (slot === undefined) continue;
    (entity.Items[index] as DataObject).Slot = new Literal(`${slot - HORSE_EQUIPMENT_SLOTS}b`);
  }
}

/** Tipped arrows now take their effects from the item that is picked up. */
function convertArrowPotion(arrow: DataObject, usage: Usage): void {
  const { Potion: potion, custom_potion_effects: effects, Color: color } = arrow;
  if (potion === undefined && effects === undefined && color === undefined) return;
  for (const key of ['Potion', 'custom_potion_effects', 'Color']) delete arrow[key];
  const contents = convertPotionContents(
    { potion, effects, color: asNumber(color) === -1 ? undefined : color },
    usage,
  );
  if (Object.keys(contents).length === 0) return;
  const defaults: DataObject = usage.isPattern ? {} : { id: 'minecraft:tipped_arrow', count: 1 };
  const item = isObject(arrow.item) ? arrow.item : defaults;
  const components = isObject(item.components) ? item.components : {};
  arrow.item = { ...item, components: { ...components, 'minecraft:potion_contents': contents } };
}
