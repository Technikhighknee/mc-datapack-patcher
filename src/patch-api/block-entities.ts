import { withNamespace } from './identifiers.ts';

/** Blocks whose block entity has another name. */
const BLOCK_ENTITIES: Record<string, string> = {
  bee_nest: 'beehive',
  beehive: 'beehive',
  chain_command_block: 'command_block',
  command_block: 'command_block',
  repeating_command_block: 'command_block',
  shield: 'banner',
  soul_campfire: 'campfire',
  spawner: 'mob_spawner',
  suspicious_gravel: 'brushable_block',
  suspicious_sand: 'brushable_block',
};
const NAMESAKE_BLOCK_ENTITIES = new Set(
  (
    'barrel beacon bell blast_furnace brewing_stand calibrated_sculk_sensor campfire chest ' +
    'chiseled_bookshelf comparator conduit crafter daylight_detector decorated_pot dispenser ' +
    'dropper enchanting_table ender_chest furnace hopper jigsaw jukebox lectern sculk_catalyst ' +
    'sculk_sensor sculk_shrieker smoker structure_block trapped_chest trial_spawner creaking_heart ' +
    'vault'
  ).split(' '),
);
const BLOCK_ENTITY_SUFFIXES: [RegExp, string][] = [
  [/_hanging_sign$/, 'hanging_sign'],
  [/_sign$/, 'sign'],
  [/_banner$/, 'banner'],
  [/_bed$/, 'bed'],
  [/(?:^|_)shulker_box$/, 'shulker_box'],
  [/_(?:head|skull)$/, 'skull'],
];

/** The type of the block entity that an item places, if it is known. */
export function blockEntityOf(item: string): string | undefined {
  if (NAMESAKE_BLOCK_ENTITIES.has(item)) return withNamespace(item);
  const id =
    BLOCK_ENTITIES[item] ?? BLOCK_ENTITY_SUFFIXES.find(([suffix]) => suffix.test(item))?.[1];
  return id && withNamespace(id);
}
