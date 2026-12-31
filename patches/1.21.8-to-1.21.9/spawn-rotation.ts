import { type Command, type Reporter, withoutDefaultNamespace } from '#patch-api';

/** Position of the former angle: `spawnpoint <targets> <x> <y> <z> <angle>`. */
const ANGLE_INDEX: Record<string, number> = { spawnpoint: 4, setworldspawn: 3 };

/** The angle was replaced with a rotation. The pitch used to be 0. */
export function addPitch(command: Command, { report }: { report: Reporter }): void {
  const { args } = command;
  const index = ANGLE_INDEX[withoutDefaultNamespace(command.name)]!;
  if (args[index]) args.splice(index + 1, 0, '0');
  else if (args.length < index && args.some((argument) => argument.includes('$('))) {
    report.warning(
      'This command now needs the pitch after the yaw. Check whether the macro arguments contain a yaw without a pitch.',
    );
  }
}
