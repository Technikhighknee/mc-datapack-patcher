import type { PatchContext } from '#patch-api';

const STORED_FUNCTION =
  /^\s*\$?execute (?:.* )?store (?:result|success) .* run function (#?[^\s{]+)/;

/** Functions without `return` do not have a result anymore. It was the number of commands. */
export function reportStoredFunctionResults(context: PatchContext): void {
  const functions = context.resources('functions').filter(({ path }) => /\.mcfunction$/.test(path));
  const returning = new Set(
    functions
      .filter(({ path }) => /^\s*\$?(?:.* run )?return\b/m.test(context.readText(path)))
      .map(({ id }) => id),
  );
  for (const { path } of functions) {
    context
      .readText(path)
      .split('\n')
      .forEach((line, index) => {
        const id = STORED_FUNCTION.exec(line)?.[1];
        if (id === undefined || returning.has(id.includes(':') ? id : `minecraft:${id}`)) return;
        context
          .reportAt(path, index + 1)
          .unsupported(
            `Functions only have a result if they use \`return\`. Nothing is stored here unless \`${id}\` returns a value. Before, the result was the number of executed commands.`,
          );
      });
  }
}
