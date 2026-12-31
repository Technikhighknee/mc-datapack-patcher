import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  renameKey,
  visitObjects,
} from '#patch-api';

const MARKER = /^(?:minecraft:)?(light|barrier)$/;

/** The particles `light` and `barrier` became variants of `block_marker`. */
export function convertMarkerParticle(command: Command): void {
  const block = MARKER.exec(command.args[0] ?? '')?.[1];
  if (block) command.args.splice(0, 1, 'block_marker', block);
}

/** Converts spawners and the particles of effect clouds at any depth. */
export function convertData(value: DataValue): DataValue {
  return visitObjects(value, (object) => {
    const block = typeof object.Particle === 'string' && MARKER.exec(object.Particle)?.[1];
    if (block) object.Particle = `block_marker ${block}`;
    convertSpawner(object);
  });
}

function convertSpawner(spawner: DataObject): void {
  const { SpawnData: current, SpawnPotentials: potentials } = spawner;
  // Empty data has no entity in either format.
  if (isObject(current) && !('entity' in current) && Object.keys(current).length > 0) {
    spawner.SpawnData = { entity: current };
  }
  if (!Array.isArray(potentials)) return;
  spawner.SpawnPotentials = potentials.map((potential) => {
    if (!isObject(potential) || potential.Entity === undefined) return potential;
    const { Entity: entity, Weight: weight = 1, ...others } = potential;
    return { ...others, weight, data: { entity } };
  });
}

/** `nether_travel` now matches other triggers. */
export function convertNetherTravel(criterion: DataObject): void {
  const { conditions } = criterion;
  if (!isObject(conditions)) return;
  renameKey(conditions, 'entered', 'start_position');
  const { exited, player } = conditions;
  if (exited === undefined) return;
  delete conditions.exited;
  conditions.player = Array.isArray(player)
    ? [
        ...player,
        {
          condition: 'minecraft:entity_properties',
          entity: 'this',
          predicate: { location: exited },
        },
      ]
    : { ...(isObject(player) ? player : {}), location: exited };
}
