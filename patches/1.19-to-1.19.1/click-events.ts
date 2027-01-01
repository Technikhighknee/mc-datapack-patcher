import type { DataObject, Usage } from '#patch-api';

/** Commands that send a signed chat message. */
const CHAT_COMMAND = /(?:^\/|\brun )(?:minecraft:)?(?:say|me|msg|tell|w|teammsg|tm)(?= |$)/;

/** Reports click events that no longer have an effect. */
export function checkClickEvent({ value: command }: DataObject, usage: Usage): void {
  const { report, isPattern, parents } = usage;
  if (typeof command !== 'string' || isPattern || command.startsWith('$(')) return;
  // The server runs the click events of signs, so the restrictions of the chat do not apply.
  if (parents.some(({ value }) => 'Text1' in value || 'Text2' in value)) return;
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
