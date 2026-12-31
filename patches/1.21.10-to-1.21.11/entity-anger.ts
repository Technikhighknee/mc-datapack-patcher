import {
  type Command,
  type DataObject,
  mapEmbeddedData,
  type Operation,
  type Reporter,
  renameKey,
  updateCommands,
  updateObjects,
  visitObjects,
  withoutDefaultNamespace,
} from '#patch-api';

/** `/summon` still understands `AngerTime`, but existing entities no longer have this field. */
const ANGER_TIME_MESSAGE =
  'The entity field `AngerTime` was removed. Use `anger_end_time`, which holds the game time at which the anger ends and is -1 for calm mobs.';

/** The field at the start of a data path or after a dot. */
const ANGRY_AT_PATH = /(^|\.)AngryAt(?=$|[.[{])/;

export const migrateEntityAnger: Operation[] = [
  updateObjects({
    title: 'Rename the entity field `AngryAt` to `angry_at` in JSON files',
    in: undefined,
    update: (object, { report }) => {
      renameAngryAt(object);
      // Entity predicates hold their data as a string.
      if (typeof object.nbt !== 'string' || !object.nbt.startsWith('{')) return;
      object.nbt = convertData(object.nbt);
      if (/\bAngerTime\b/.test(object.nbt)) report.unsupported(ANGER_TIME_MESSAGE);
    },
  }),
  updateCommands({
    title: 'Rename the entity field `AngryAt` to `angry_at` in commands and report `AngerTime`',
    update: (command, { report }) => convertCommand(command, report),
  }),
];

function convertCommand(command: Command, report: Reporter): void {
  const { args } = command;
  if (withoutDefaultNamespace(command.name) === 'data' && args[1] === 'storage') {
    // The datapack chooses the names in its own storage.
    convertEntityPaths(args);
  } else {
    command.args = args.map((argument, index) =>
      index < command.freeTextStart ? convertData(argument) : argument,
    );
    convertEntityPaths(command.args);
  }
  const isSummon = withoutDefaultNamespace(command.name) === 'summon';
  if (!isSummon && /\bAngerTime\b/.test(command.syntax)) report.unsupported(ANGER_TIME_MESSAGE);
}

/** Data paths follow `entity <target>`, for example in `data get entity @s AngryAt`. */
function convertEntityPaths(args: string[]): void {
  args.forEach((argument, index) => {
    if (args[index - 2] !== 'entity') return;
    args[index] = argument.replace(ANGRY_AT_PATH, '$1angry_at');
  });
}

function convertData(text: string): string {
  if (!text.includes('AngryAt')) return text;
  return mapEmbeddedData(text, (data) => visitObjects(data, renameAngryAt));
}

function renameAngryAt(entity: DataObject): void {
  if ('AngryAt' in entity && !('angry_at' in entity)) renameKey(entity, 'AngryAt', 'angry_at');
}
