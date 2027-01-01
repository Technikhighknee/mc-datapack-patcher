import type { Command, Reporter } from '#patch-api';

/** What depends on the position: relative coordinates, selectors, and functions, which can. */
const USES_POSITION = /^[~^]|^@p|^@[a-z]\[.*\b(?:distance|d[xyz]|sort)=|^function$/;

const LOCAL = /^\^/;

/**
 * `execute in` used to keep the coordinates and now scales them between dimensions. Setting the
 * same position again afterwards keeps the old behavior, if the command tells the position.
 */
export function keepPositionInDimensions(
  command: Command,
  { report }: { report: Reporter },
  next?: Command,
): void {
  const result: string[] = [];
  /** Subcommands that set the current position again. Undefined if it is not known. */
  let position: string[] | undefined;
  const { args } = command;

  for (let index = 0; index < args.length; index++) {
    const name = args[index]!;
    const values = args.slice(index + 1, index + 1 + countValues(args, index));
    result.push(name, ...values);
    index += values.length;

    switch (name) {
      case 'at':
        position = values[0] === '@s' ? ['positioned', 'as', '@s'] : undefined;
        break;
      case 'positioned':
        position = setPosition(position, values);
        break;
      case 'align':
        position = position && [...position, name, ...values];
        break;
      case 'as':
        if (position?.includes('@s')) position = undefined;
        break;
      case 'rotated':
      case 'facing':
      case 'anchored':
        if (position?.some((value) => LOCAL.test(value))) position = undefined;
        break;
      case 'in': {
        if (!usesPosition([...args.slice(index + 1), ...(next ? [next.name, ...next.args] : [])]))
          break;
        if (position) result.push(...position);
        else {
          report.warning(
            '`execute in` now scales the position between dimensions, so relative coordinates in the Nether are divided by 8. Add `positioned` after it if this command needs a certain position.',
          );
        }
      }
    }
  }
  command.args = result;
}

/** The number of values of a subcommand. Conditions can have any number, which are not needed. */
function countValues(args: readonly string[], index: number): number {
  const next = args[index + 1];
  switch (args[index]) {
    case 'positioned':
      return next === 'as' ? 2 : 3;
    case 'rotated':
      return 2;
    case 'facing':
      return 3;
    case 'as':
    case 'at':
    case 'in':
    case 'align':
    case 'anchored':
      return 1;
    default:
      return 0;
  }
}

function setPosition(
  before: string[] | undefined,
  values: readonly string[],
): string[] | undefined {
  const command = ['positioned', ...values];
  if (values[0] === 'as') return values[1] === '@s' ? command : undefined;
  const isAbsolute = values.every((value) => /^[-.\d]/.test(value));
  return isAbsolute ? command : before && [...before, ...command];
}

function usesPosition(rest: readonly string[]): boolean {
  for (const [index, name] of rest.entries()) {
    if (name === 'at') return false;
    if (name === 'positioned' && /^(?:as$|[-.\d])/.test(rest[index + 1] ?? '')) return false;
    if (USES_POSITION.test(name)) return true;
  }
  return false;
}
