import { type Command, withoutDefaultNamespace } from '#patch-api';

/** The data paths a command reads or writes, e.g. `Pos[0]` in `data get entity @s Pos[0]`. */
export function dataPaths(command: Command): string[] {
  const { args } = command;
  const name = withoutDefaultNamespace(command.name);
  if (name !== 'data' && name !== 'execute') return [];
  return args.flatMap((argument, index) => {
    const before = args[index - 1] ?? '';
    // `entity <target> <path>` and `block <x> <y> <z> <path>` follow these words.
    const isTarget = ['get', 'remove', 'result', 'success'].includes(before);
    const length = argument === 'entity' ? 2 : argument === 'block' ? 4 : undefined;
    const path = isTarget && length !== undefined ? args[index + length] : undefined;
    return path === undefined ? [] : [path];
  });
}
