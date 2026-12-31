import {
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
} from '#patch-api';

const REMOVED = ['minecraft:system', 'minecraft:game_info', 'minecraft:tellraw_command'];

/** Vanilla split these chat types. Only the incoming message used the old chat type. */
const RENAMED: Record<string, string> = {
  msg_command: 'msg_command_incoming',
  team_msg_command: 'team_msg_command_incoming',
};

export const migrateChatTypes = customOperation(
  'Convert chat types to the simplified format and rename the split ones',
  (context) => {
    for (const file of context.resources('chat_type')) {
      const report = context.reportAt(file.path);
      if (REMOVED.includes(file.id)) {
        report.unsupported(
          `The chat type \`${file.id}\` was removed because chat types only apply to player chat. Delete this file and format system messages with \`/tellraw\` or \`/title\`.`,
        );
        continue;
      }
      const chatType = context.readJson(file.path);
      if (!isObject(chatType)) continue;
      convertChatType(chatType, report);
      context.writeJson(file.path, chatType);

      const renamed = RENAMED[file.id.replace(/^minecraft:/, '')];
      if (renamed) context.move(file.path, file.path.replace(/[^/]+(?=\.json$)/, renamed));
    }
  },
);

function convertChatType(chatType: DataObject, report: Reporter): void {
  if (chatType.overlay !== undefined) {
    delete chatType.overlay;
    report.warning(
      'Chat types can no longer display an overlay, so it was removed. Use `/title ... actionbar` instead.',
    );
  }
  for (const property of ['chat', 'narration']) {
    const display = chatType[property];
    const decoration = isObject(display) ? display.decoration : undefined;
    if (!isObject(decoration)) {
      if (isObject(display) && display.translation_key !== undefined) continue;
      report.unsupported(
        `A chat type now requires a decoration in \`${property}\`. Add its \`translation_key\` and \`parameters\`.`,
      );
      continue;
    }
    const parameters = decoration.parameters;
    if (Array.isArray(parameters)) decoration.parameters = parameters.map(renameParameter);
    chatType[property] = decoration;
  }
}

function renameParameter(parameter: DataValue): DataValue {
  return parameter === 'team_name' ? 'target' : parameter;
}
