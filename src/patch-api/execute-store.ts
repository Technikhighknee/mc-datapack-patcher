/** The number of arguments after `store result`, including the kind of the target. */
const TARGET_LENGTH: Record<string, number> = {
  score: 3,
  bossbar: 3,
  entity: 5,
  block: 7,
  storage: 5,
};

export interface StoringCommand {
  /** The subcommands before the first `store`. They can move out of a generated function. */
  before: string[];
  /** The first `store` and everything after it, without `run`. */
  storing: string[];
  /** Like `storing`, but without anything that stores. Tells where and as whom the command runs. */
  context: string[];
}

/**
 * Takes the arguments of an `execute ... run` apart that stores the result of the next command, so
 * several commands in a function can find this result. Returns undefined if nothing is stored.
 */
export function splitAtStore(args: readonly string[]): StoringCommand | undefined {
  const start = args.indexOf('store');
  if (start === -1) return undefined;
  const storing = args.slice(start, args.at(-1) === 'run' ? -1 : undefined);
  const context = [...storing];
  for (let index = context.indexOf('store'); index !== -1; index = context.indexOf('store')) {
    context.splice(index, 2 + (TARGET_LENGTH[context[index + 2] ?? ''] ?? 0));
  }
  return { before: args.slice(0, start), storing, context };
}
