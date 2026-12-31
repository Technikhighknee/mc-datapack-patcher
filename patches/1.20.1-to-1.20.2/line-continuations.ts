import type { PatchContext } from '#patch-api';

/**
 * A backslash at the end of a line now joins it with the next line, even in comments. A decorated
 * comment would therefore swallow the following command.
 *
 * This works on the raw text, because operations for commands do not visit comments.
 */
export function protectTrailingBackslashes(context: PatchContext): void {
  for (const { path } of context.resources('functions')) {
    if (!path.endsWith('.mcfunction')) continue;
    const lines = context.readText(path).split('\n');
    const updated = lines.map((line, index) => {
      if (!/\\\s*$/.test(line)) return line;
      if (line.trimStart().startsWith('#')) return line.replace(/\s*$/, (end) => ` #${end}`);
      context
        .reportAt(path, index + 1)
        .unsupported(
          'A backslash at the end of a line now joins the command with the next line. Remove the backslash or add another character after it.',
        );
      return line;
    });
    context.writeText(path, updated.join('\n'));
  }
}
