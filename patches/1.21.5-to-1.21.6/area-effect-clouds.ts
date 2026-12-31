import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  mapEmbeddedData,
  type Reporter,
  renameKey,
  visitObjects,
  withoutDefaultNamespace,
} from '#patch-api';

const AREA_EFFECT_CLOUD = 'area_effect_cloud';

/** `Particle` at the start of a data path. No other entity has a field with this name. */
const PARTICLE_PATH = /^Particle(?=[.{]|$)/;

/** The game used to replace the color of these particles with the color of the potion. */
function usedPotionColor(particle: DataValue | undefined): boolean {
  return (
    isObject(particle) &&
    (isSameId(particle.type, 'entity_effect') || isSameId(particle.type, 'tinted_leaves'))
  );
}

/** Converts the data of an area effect cloud. */
export function convertCloud(cloud: DataObject, report: Reporter): void {
  const particle = cloud.Particle;
  if (particle === undefined) return;
  if (
    isObject(particle) &&
    isSameId(particle.type, 'entity_effect') &&
    cloud.potion_contents !== undefined
  ) {
    // This is what a cloud shows by default. A custom particle would override the potion color.
    delete cloud.Particle;
    return;
  }
  // The new name had no meaning before.
  delete cloud.custom_particle;
  renameKey(cloud, 'Particle', 'custom_particle');
  if (usedPotionColor(particle)) {
    report.warning(
      'The color of this area effect cloud used to come from its potion contents. Now the `color` of `custom_particle` is shown. Check the color.',
    );
  }
}

/** Converts clouds that are identified by their `id`, such as passengers. */
export function convertNestedCloud(entity: DataObject, { report }: { report: Reporter }): void {
  if (isSameId(entity.id, AREA_EFFECT_CLOUD)) convertCloud(entity, report);
}

export function convertCloudCommand(command: Command, { report }: { report: Reporter }): void {
  const { args } = command;
  const convertArgument = (index: number) => {
    if (args[index] === undefined) return;
    args[index] = mapEmbeddedData(args[index], (data) => {
      if (isObject(data)) convertCloud(data, report);
      return data;
    });
  };

  for (let index = 0; index < command.freeTextStart; index++) {
    const argument = args[index]!;
    if (argument.startsWith('@')) args[index] = convertSelector(argument, report);
    else {
      args[index] = mapEmbeddedData(argument, (data) =>
        visitObjects(data, (object) => convertNestedCloud(object, { report })),
      );
    }
  }

  const name = withoutDefaultNamespace(command.name);
  if (name === 'summon' && isSameId(args[0], AREA_EFFECT_CLOUD)) convertArgument(4);
  if (name === 'data' && args[0] === 'merge' && args[1] === 'entity') convertArgument(3);
  if (name === 'data' || name === 'execute') convertPaths(args, report);
}

/** Renames the field in data paths, which always follow `entity <target>`. */
function convertPaths(args: string[], report: Reporter): void {
  args.forEach((argument, index) => {
    if (args[index - 2] !== 'entity' || !PARTICLE_PATH.test(argument)) return;
    args[index] = argument.replace(PARTICLE_PATH, 'custom_particle');
    report.warning(
      'The field `Particle` of area effect clouds was renamed to `custom_particle`. It only exists if the particle was set explicitly, and its color now replaces the potion color. Check this command.',
    );
  });
}

function convertSelector(selector: string, report: Reporter): string {
  return mapEmbeddedData(selector, (data) => {
    if (isObject(data)) convertCloudPattern(data, report);
    return data;
  });
}

/** Converts data that is compared with a cloud, as in `@e[nbt={...}]`. */
export function convertCloudPattern(pattern: DataObject, report: Reporter): void {
  if (pattern.Particle === undefined) return;
  if (usedPotionColor(pattern.Particle)) {
    report.unsupported(
      'Area effect clouds no longer store the particle that belongs to their potion. Compare another field, for example `potion_contents` or a tag.',
    );
    return;
  }
  renameKey(pattern, 'Particle', 'custom_particle');
}
