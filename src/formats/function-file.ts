/** A command in a `.mcfunction` file together with its position in the original text. */
export interface FunctionCommand {
  text: string;
  /** One-based line number where the command starts. */
  line: number;
}

/**
 * Rewrites the commands of a function file. Comments, blank lines and untouched commands keep
 * their exact text. If nothing is left of a command, its line disappears.
 *
 * @param joinsLines Whether `\` at the end of a line continues the command in the next line.
 */
export function mapFunctionCommands(
  source: string,
  transform: (command: FunctionCommand) => string,
  { joinsLines }: { joinsLines: boolean },
): string {
  // Like the game, accept every kind of line break. Odd entries are the breaks themselves.
  const parts = source.split(/(\r\n|\r|\n)/);
  let output = '';
  for (let index = 0; index < parts.length; index += 2) {
    const start = index;
    let text = parts[index]!;
    while (joinsLines && text.trimEnd().endsWith('\\') && index < parts.length - 2) {
      index += 2;
      text = text.trimEnd().slice(0, -1) + parts[index]!.trimStart();
    }
    const original = parts.slice(start, index + 1).join('');
    const isCommand = text.trim() !== '' && !text.trimStart().startsWith('#');
    const result = isCommand ? transform({ text, line: start / 2 + 1 }) : text;
    if (isCommand && result === '') continue;
    output += (result === text ? original : result) + (parts[index + 1] ?? '');
  }
  return output;
}
