import { type Command, isSameId } from '#patch-api';

/** An inline loot table without pools drops nothing, like the removed `minecraft:empty`. */
const INLINE_EMPTY_TABLE = '{}';

/** `/loot <target> loot <table>` and `/loot <target> fish <table> <position> [<tool>]` */
export function replaceEmptyLootTable(command: Command): void {
  command.args = command.args.map((argument, index) => {
    const source = command.args[index - 1];
    const isTable = source === 'loot' || source === 'fish';
    return isTable && isSameId(argument, 'empty') ? INLINE_EMPTY_TABLE : argument;
  });
}
