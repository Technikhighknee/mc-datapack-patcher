import {
  type Command,
  type DataObject,
  isObject,
  mapEmbeddedData,
  type Reporter,
  renameKey,
} from '#patch-api';

const OLD_PATH = 'respawn.angle';
const NEW_PATH = 'respawn.yaw';

/** Renames the field in data that is compared with a player. */
export function convertPlayerPattern(data: string): string {
  return mapEmbeddedData(data, (player) => {
    if (isObject(player) && isObject(player.respawn) && player.respawn.yaw === undefined) {
      renameKey(player.respawn, 'angle', 'yaw');
    }
    return player;
  });
}

/** Converts `{nbt:"respawn.angle",entity:"@s"}`. */
export function convertTextComponent(component: DataObject): void {
  if (component.entity !== undefined && component.nbt === OLD_PATH) component.nbt = NEW_PATH;
}

/** Converts selectors, and data paths, which always follow `entity <target>`. */
export function convertPlayerData(command: Command, { report }: { report: Reporter }): void {
  const { args } = command;
  for (let index = 0; index < command.freeTextStart; index++) {
    const argument = args[index]!;
    if (argument.startsWith('@')) args[index] = convertPlayerPattern(argument);
    if (args[index - 2] !== 'entity') continue;
    if (argument === OLD_PATH) args[index] = NEW_PATH;
    if (argument === 'respawn.dimension') {
      report.warning(
        'The field `respawn.dimension` of players used to be missing if the spawn point was in the Overworld. Now it is always present. Check this command.',
      );
    }
  }
}
