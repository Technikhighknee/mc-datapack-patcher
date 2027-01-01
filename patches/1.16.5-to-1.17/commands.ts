import {
  type Command,
  type CommandLocation,
  parseStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';

/** `replaceitem entity @s <slot> <item>` is `item replace entity @s <slot> with <item>` now. */
export function convertReplaceItem(command: Command): void {
  const { args } = command;
  const slot = args[0] === 'block' ? 4 : 2;
  if (args.length < slot + 2) return;
  command.name = 'item';
  command.args = ['replace', ...args.slice(0, slot + 1), 'with', ...args.slice(slot + 1)];
}

const MAXIMUM_STACKS = 100;

/** Items that do not stack to 64, taken from the generated data of the game. */
const UNSTACKABLE =
  /^(?:.+_(?:axe|banner_pattern|bed|boat|boots|bucket|chestplate|helmet|hoe|horse_armor|leggings|minecart|on_a_stick|pickaxe|shovel|soup|stew|sword)|music_disc_.+|.*potion|.*shulker_box|bow|cake|crossbow|debug_stick|elytra|enchanted_book|fishing_rod|flint_and_steel|knowledge_book|minecart|saddle|shears|shield|totem_of_undying|trident|writable_book)$/;
const STACKS_TO_16 =
  /^(?:.+_(?:banner|sign)|armor_stand|bucket|egg|ender_pearl|honey_bottle|snowball|written_book)$/;

function stackSizeOf(item: string): number {
  const name = withoutDefaultNamespace(item);
  if (UNSTACKABLE.test(name)) return 1;
  return STACKS_TO_16.test(name) ? 16 : 64;
}

/** One `/give` is limited to 100 stacks, so larger amounts need several commands. */
export function splitLargeGive(command: Command, { createFunction }: CommandLocation): void {
  const [targets, item, amount] = command.args;
  if (targets === undefined || item === undefined || amount === undefined) return;
  const maximum = MAXIMUM_STACKS * stackSizeOf(parseStructuredArgument(item).head);
  const count = Number(amount);
  if (!(count > maximum)) return;
  const steps: string[] = [];
  for (let rest = count; rest > 0; rest -= maximum) {
    steps.push(`give @s ${item} ${Math.min(rest, maximum)}`);
  }
  // Selectors can be random, so every step has to mean the same players.
  const call = ['function', createFunction(steps)];
  [command.name = '', ...command.args] =
    targets === '@s' ? call : ['execute', 'as', targets, 'run', ...call];
}

const LARGEST_BORDER = 59_999_968;

export function limitBorder({ args }: Command, { report }: CommandLocation): void {
  const size = Number(args[1]);
  if ((args[0] !== 'set' && args[0] !== 'add') || !(Math.abs(size) > LARGEST_BORDER)) return;
  args[1] = String(Math.sign(size) * LARGEST_BORDER);
  report.warning(
    `The size of the world border is limited to ${LARGEST_BORDER} now, so this command uses it instead of ${size}.`,
  );
}
