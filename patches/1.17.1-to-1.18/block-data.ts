import {
  argument,
  type Change,
  type DataObject,
  type DataValue,
  entity,
  isObject,
  type,
  withoutDefaultNamespace,
} from '#patch-api';

const MARKERS = ['light', 'barrier'];

/** Empty data of a spawner has no entity in either format. */
const isEntity = (data: DataValue | undefined): data is DataObject =>
  isObject(data) && !('entity' in data) && Object.keys(data).length > 0;

export const blockDataChanges: Change[] = [
  {
    title: 'The particle `block_marker` replaces `light` and `barrier`',
    at: argument('particle'),
    rewrite: convertParticle,
    mentions: MARKERS,
  },
  {
    title: 'Effect clouds use the particle `block_marker` instead of `light` and `barrier`',
    at: entity('area_effect_cloud'),
    values: {
      Particle: {
        convert: (particle) =>
          typeof particle === 'string' ? convertParticle(particle) : particle,
      },
    },
  },
  {
    title: 'The `SpawnData` of spawners contains the entity in `entity`',
    at: [type('Spawner'), type('SpawnerMinecart')],
    values: {
      SpawnData: {
        convert: (data) => (isEntity(data) ? { entity: data } : data),
        isStructure: true,
        path: 'entity',
      },
    },
  },
  {
    title: 'The `SpawnPotentials` of spawners contain `weight` and `data`',
    at: type('SpawnPotential'),
    update: (potential) => {
      const { Entity: entity, Weight: weight = 1 } = potential;
      if (entity === undefined) return;
      delete potential.Entity;
      delete potential.Weight;
      Object.assign(potential, { weight, data: { entity } });
    },
    mentions: ['Entity', 'Weight'],
  },
];

function convertParticle(particle: string): string {
  const name = withoutDefaultNamespace(particle);
  return MARKERS.includes(name) ? `block_marker ${name}` : particle;
}
