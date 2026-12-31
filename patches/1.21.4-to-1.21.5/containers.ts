import {
  type Command,
  isSameId,
  parseStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';

/** Blocks whose items were removed when a command placed the same block again. */
const CONTAINERS = [
  'barrel',
  'blast_furnace',
  'brewing_stand',
  'campfire',
  'chest',
  'chiseled_bookshelf',
  'crafter',
  'decorated_pot',
  'dispenser',
  'dropper',
  'furnace',
  'hopper',
  'jukebox',
  'lectern',
  'smoker',
  'soul_campfire',
  'trapped_chest',
];

/**
 * `/setblock` and `/fill` keep the data of a block entity if the same block already exists. The
 * data `{}` clears it, which used to happen to the items of containers.
 */
export function clearPlacedContainers(command: Command): void {
  const { args } = command;
  const index = withoutDefaultNamespace(command.name) === 'setblock' ? 3 : 6;
  const block = args[index];
  const mode = args[index + 1];
  // `destroy` removes the old block first, and `keep` only replaces air.
  if (block === undefined || mode === 'destroy' || mode === 'keep') return;
  const { head, data } = parseStructuredArgument(block);
  const isContainer =
    CONTAINERS.some((id) => isSameId(head, id)) ||
    /^(?:minecraft:)?(?:[a-z_]+_)?shulker_box$/.test(head);
  if (isContainer && data === '') args[index] = `${block}{}`;
}
