import { type Command, withoutDefaultNamespace } from '#patch-api';

/** Words after which `/data` and `/execute` expect a target such as `entity @s <path>`. */
const BEFORE_TARGET = /^(?:get|remove|modify|from|data|result|success)$/;

const TARGET_LENGTH: Record<string, number> = { entity: 1, block: 3, storage: 1 };

/** The argument indexes of all data paths, e.g. of `Pos[0]` in `data get entity @s Pos[0]`. */
export function dataPathIndexes(command: Command): number[] {
  const name = withoutDefaultNamespace(command.name);
  if (name !== 'data' && name !== 'execute') return [];
  return command.args.flatMap((argument, index) => {
    const isFirst = index === 0 && name === 'data';
    const length = TARGET_LENGTH[argument];
    const isTarget = !isFirst && BEFORE_TARGET.test(command.args[index - 1] ?? '');
    const path = index + (length ?? 0) + 1;
    return isTarget && length !== undefined && path < command.args.length ? [path] : [];
  });
}
