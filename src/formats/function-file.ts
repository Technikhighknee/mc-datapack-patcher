/** A command in a `.mcfunction` file together with its position in the original text. */
export interface FunctionCommand {
  text: string;
  /** One-based line number where the command starts. */
  line: number;
}

/**
 * Rewrites the commands of a function file. Comments, blank lines and untouched commands keep
 * their exact text.
 *
 * @param joinsLines Whether `\` at the end of a line continues the command in the next line.
 */
export function mapFunctionCommands(
  source: string,
  transform: (command: FunctionCommand) => string,
  { joinsLines }: { joinsLines: boolean },
): string {
  const lines = source.split('\n');
  const output: string[] = [];
  for (let index = 0; index < lines.length; index++) {
    const start = index;
    let text = withoutCarriageReturn(lines[index]!);
    while (joinsLines && text.trimEnd().endsWith('\\') && index < lines.length - 1) {
      index++;
      text = text.trimEnd().slice(0, -1) + withoutCarriageReturn(lines[index]!).trimStart();
    }
    const original = lines.slice(start, index + 1).join('\n');
    const isCommand = text.trim() !== '' && !text.trimStart().startsWith('#');
    const result = isCommand ? transform({ text, line: start + 1 }) : text;
    const lineEnding = original.endsWith('\r') ? '\r' : '';
    output.push(result === text ? original : result + lineEnding);
  }
  return output.join('\n');
}

function withoutCarriageReturn(line: string): string {
  return line.endsWith('\r') ? line.slice(0, -1) : line;
}
