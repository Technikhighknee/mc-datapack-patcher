import { type DataValue, isObject, mapEmbeddedData, type Reporter } from '#patch-api';

/** Commands that send a signed chat message. */
const CHAT_COMMAND = /(?:^\/|\brun )(?:minecraft:)?(?:say|me|msg|tell|w|teammsg|tm)(?= |$)/;

/** The server runs the click events of signs, so the restrictions of the chat do not apply. */
const SIGN_TEXT = /^Text[1-4]$/;

/** Reports click events that no longer have an effect, including those in text written as a string. */
export function checkClickEvents(value: DataValue, report: Reporter): DataValue {
  if (typeof value === 'string') {
    return mapEmbeddedData(value, (text) => checkClickEvents(text, report));
  }
  if (Array.isArray(value)) {
    for (const item of value) checkClickEvents(item, report);
  } else if (isObject(value)) {
    if (value.action === 'run_command' && typeof value.value === 'string') {
      checkCommand(value.value, report);
    }
    for (const [key, child] of Object.entries(value)) {
      if (child !== undefined && !SIGN_TEXT.test(key)) checkClickEvents(child, report);
    }
  }
  return value;
}

function checkCommand(command: string, report: Reporter): void {
  if (!command.startsWith('/')) {
    report.unsupported(
      `The \`run_command\` click event can no longer send the chat message "${command}". Run a command that starts with \`/\`, for example \`/trigger\`.`,
    );
  } else if (CHAT_COMMAND.test(command)) {
    report.unsupported(
      `The \`run_command\` click event can no longer run "${command}" because it sends a chat message. Use \`/tellraw\` instead.`,
    );
  }
}
