import { applyChanges, definePatch, type } from '#patch-api';
import { migrateChatTypes } from './chat-types.ts';
import { checkClickEvent } from './click-events.ts';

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
    applyChanges([
      {
        title: 'Click events can no longer send chat messages',
        at: type('RunCommand'),
        update: checkClickEvent,
        mentions: ['clickEvent'],
      },
    ]),
  ],
});
