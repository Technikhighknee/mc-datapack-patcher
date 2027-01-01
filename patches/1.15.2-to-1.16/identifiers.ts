import { type Change, type Command, customOperation, reference } from '#patch-api';

export const identifierChanges: Change[] = [
  {
    title: 'Zombified piglins replace zombie pigmen',
    at: reference('entity_type'),
    rename: { zombie_pigman: 'zombified_piglin' },
  },
  {
    title: 'The spawn egg of zombie pigmen was renamed',
    at: reference('item'),
    rename: { zombie_pigman_spawn_egg: 'zombified_piglin_spawn_egg' },
  },
  {
    title: 'The loot table of zombie pigmen was renamed',
    at: reference('loot_table'),
    rename: { 'entities/zombie_pigman': 'entities/zombified_piglin' },
  },
  {
    title: 'The biome `nether_wastes` replaces `nether`',
    at: [reference('biome'), reference('worldgen/biome')],
    rename: { nether: 'nether_wastes' },
  },
  {
    title: 'The sounds of zombie pigmen and the music of the Nether were renamed',
    at: reference('sound_event'),
    rename: {
      'entity.zombie_pigman.ambient': 'entity.zombified_piglin.ambient',
      'entity.zombie_pigman.angry': 'entity.zombified_piglin.angry',
      'entity.zombie_pigman.death': 'entity.zombified_piglin.death',
      'entity.zombie_pigman.hurt': 'entity.zombified_piglin.hurt',
      'music.nether': 'music.nether.nether_wastes',
    },
  },
];

/** Structures were written as `Pillager_Outpost`. */
export function lowerStructure({ args }: Command): void {
  if (args[0] !== undefined) args[0] = args[0].toLowerCase();
}

const REMOVED_ADVANCEMENT = 'husbandry/break_diamond_hoe';

/** Keeps an advancement that the game no longer has, if the datapack uses it. */
export const keepRemovedAdvancement = customOperation(
  `Define the removed advancement \`${REMOVED_ADVANCEMENT}\` if the datapack uses it`,
  (context) => {
    const path = `data/minecraft/advancements/${REMOVED_ADVANCEMENT}.json`;
    const isUsed = context
      .resources()
      .filter(({ path: name }) => /\.(?:json|mcfunction)$/.test(name))
      .some((file) => context.readText(file.path).includes(REMOVED_ADVANCEMENT));
    if (!isUsed || context.exists(path)) return;
    context.writeJson(path, {
      parent: 'minecraft:husbandry/plant_seed',
      display: {
        icon: { item: 'minecraft:diamond_hoe', nbt: '{Damage:0}' },
        title: { translate: 'advancements.husbandry.break_diamond_hoe.title' },
        description: { translate: 'advancements.husbandry.break_diamond_hoe.description' },
        frame: 'challenge',
      },
      rewards: { experience: 100 },
      criteria: {
        broke_hoe: {
          trigger: 'minecraft:item_durability_changed',
          conditions: { item: { item: 'minecraft:diamond_hoe' }, durability: 0 },
        },
      },
    });
  },
);
