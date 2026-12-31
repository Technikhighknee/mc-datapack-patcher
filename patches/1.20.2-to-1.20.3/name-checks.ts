import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  mapEmbeddedData,
  type Reporter,
  visitObjects,
} from '#patch-api';

const PLAIN_TEXT = /^\s*\{\s*"text"\s*:\s*("(?:[^"\\]|\\.)*")\s*\}\s*$/;

/**
 * The game compares the names of entities as text, and now stores `{"text":"Bob"}` as `"Bob"`.
 */
export function convertNameChecks(command: Command, report: Reporter): void {
  command.args = command.args.map((argument) => {
    const isCheck = argument.startsWith('@') || command.name === 'execute';
    if (!isCheck) return argument;
    return mapEmbeddedData(argument, (value) => convertComparedData(value, report));
  });
}

export function convertNameCheckInPredicate(object: DataObject, report: Reporter): void {
  if (typeof object.nbt !== 'string') return;
  object.nbt = mapEmbeddedData(object.nbt, (value) => convertComparedData(value, report));
}

function convertComparedData(value: DataValue, report: Reporter): DataValue {
  return visitObjects(value, (object) => {
    if (typeof object.CustomName === 'string') {
      object.CustomName = convertStoredText(object.CustomName, report);
    }
    for (const side of [object.front_text, object.back_text]) {
      if (!isObject(side) || !Array.isArray(side.messages)) continue;
      side.messages = side.messages.map((text) =>
        typeof text === 'string' ? convertStoredText(text, report) : text,
      );
    }
  });
}

function convertStoredText(text: string, report: Reporter): string {
  const plainText = PLAIN_TEXT.exec(text)?.[1];
  if (plainText !== undefined) return plainText;
  if (/^\s*[{[]/.test(text)) {
    report.unsupported(
      'The game now stores text components in a different form, so this comparison fails. Look up the new form with `/data get`, or use a tag or the selector argument `name` instead.',
    );
  }
  return text;
}
