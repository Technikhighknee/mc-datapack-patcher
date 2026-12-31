import type { Command } from '#patch-api';

export type DataTarget = 'block' | 'entity' | 'storage';

const COORDINATE = /^[~^\d.-]/;

/** Updates the data paths of `/data` and `/execute`, such as `Text1` in `data get block ~ ~ ~ Text1`. */
export function mapDataPaths(
  command: Command,
  transform: (path: string, target: DataTarget) => string,
): void {
  if (!/^(?:data|execute)$/.test(command.name)) return;
  command.args.forEach((argument, index) => {
    const isBlock =
      argument === 'block' &&
      command.args.slice(index + 1, index + 4).every((part) => COORDINATE.test(part));
    if (!isBlock && argument !== 'entity' && argument !== 'storage') return;
    const pathIndex = index + (isBlock ? 4 : 2);
    const path = command.args[pathIndex];
    if (path !== undefined) command.args[pathIndex] = transform(path, argument as DataTarget);
  });
}
