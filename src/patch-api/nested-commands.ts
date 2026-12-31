import { type DataValue, visitObjects } from '../formats/data.ts';
import { parseJson, stringifyJson } from '../formats/json.ts';
import { DataSyntaxError } from '../formats/text-scanner.ts';

const HINT = /\bCommand\b|run_command/;

/** A cheap check that avoids parsing data without commands. */
export function mayContainCommands(text: string): boolean {
  return HINT.test(text);
}

/**
 * Transforms commands stored in data: the `Command` of command blocks, and `run_command` click
 * events. Text components written as a JSON string (`CustomName:'{"text":...}'`) are included.
 */
export function mapNestedCommands(
  value: DataValue,
  transform: (command: string) => string,
): DataValue {
  const mapStrings = (current: DataValue): DataValue => {
    if (typeof current === 'string') return mapEncodedText(current, transform);
    return Array.isArray(current) ? current.map(mapStrings) : current;
  };
  return visitObjects(mapStrings(value), (object) => {
    if (typeof object.Command === 'string') object.Command = transform(object.Command);
    if (object.action === 'run_command') {
      // Since 1.21.5 the property is named `command` instead of `value`.
      const property = typeof object.command === 'string' ? 'command' : 'value';
      const command = object[property];
      // Without a slash, older versions send the text as a chat message.
      const isCommand = property === 'command' || String(command).startsWith('/');
      if (typeof command === 'string' && isCommand) object[property] = transform(command);
    }
    for (const [key, child] of Object.entries(object)) {
      if (child !== undefined && key !== 'Command') object[key] = mapStrings(child);
    }
  });
}

function mapEncodedText(text: string, transform: (command: string) => string): string {
  if (!/^\s*[{[]/.test(text) || !mayContainCommands(text)) return text;
  try {
    const { value } = parseJson(text, { preserveNumberText: true });
    const before = stringifyJson(value, '');
    const after = stringifyJson(mapNestedCommands(value, transform), '');
    return before === after ? text : after;
  } catch (error) {
    if (error instanceof DataSyntaxError) return text;
    throw error;
  }
}
