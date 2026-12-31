import { definePatch, mapEmbeddedData, updateCommands, updateJson } from '#patch-api';
import { migrateChatTypes } from './chat-types.ts';
import { checkClickEvents } from './click-events.ts';

export default definePatch({
  summary:
    'Simplifies chat types and reports click events that send chat messages, which is no longer possible.',
  packFormat: { from: 10, to: 10 },
  compatibility: 'verified',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.19.1 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/23EOf0EiufMq3rgIkf8oQH.json',
    },
  ],
  limitations: [
    'Click events whose text is assembled at runtime, for example in storage, are not checked.',
  ],
  operations: [
    migrateChatTypes,
    updateJson({
      title: 'Report click events in JSON files that can no longer send chat messages',
      in: undefined,
      update: (json, { report }) => checkClickEvents(json, report),
    }),
    updateCommands({
      title: 'Report click events in commands that can no longer send chat messages',
      update: (command, { report }) => {
        for (const argument of command.args.slice(0, command.freeTextStart)) {
          mapEmbeddedData(argument, (value) => checkClickEvents(value, report));
        }
      },
    }),
  ],
});
