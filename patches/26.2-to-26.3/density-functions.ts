import {
  type DataObject,
  type DataValue,
  isSameId,
  renameKey,
  replaceProperties,
  visitObjects,
  withoutDefaultNamespace,
} from '#patch-api';
import { convertNoise } from './noises.ts';

/** The size in blocks of the grid between whose points `interpolated` interpolates. */
export interface CellSize {
  xz: number;
  y: number;
}

/** The shape of the main island, which `end_islands` used to include. */
const END_MAIN_ISLAND = {
  type: 'minecraft:slice',
  axis: 'y',
  coordinate: 0,
  input: {
    type: 'minecraft:mul',
    left: {
      type: 'minecraft:sub',
      left: {
        type: 'minecraft:clamp',
        input: {
          type: 'minecraft:sub',
          left: 100,
          right: { type: 'minecraft:distance_to_point', metric: 'euclidean', point: [0, 0, 0] },
        },
        min: -100,
        max: 80,
      },
      right: 8,
    },
    right: 0.0078125,
  },
};

/** Converts a density function including all functions and noises inside it. */
export function convertDensityFunction(value: DataValue, cellSize: CellSize): DataValue {
  return visitObjects(value, (object) => {
    convertNoise(object);
    return convertFunction(object, cellSize);
  });
}

// biome-ignore lint/suspicious/noConfusingVoidType: most functions are modified in place
function convertFunction(density: DataObject, cellSize: CellSize): DataValue | void {
  if (typeof density.type !== 'string') return;
  switch (withoutDefaultNamespace(density.type)) {
    case 'constant':
      renameKey(density, 'argument', 'value');
      break;
    case 'add':
    case 'mul':
    case 'min':
    case 'max':
      renameKey(density, 'argument1', 'left');
      renameKey(density, 'argument2', 'right');
      break;
    case 'abs':
    case 'square':
    case 'cube':
    case 'half_negative':
    case 'quarter_negative':
    case 'squeeze':
    case 'blend_density':
      renameKey(density, 'argument', 'input');
      break;
    case 'invert':
      density.type = 'minecraft:reciprocal';
      renameKey(density, 'argument', 'input');
      break;
    case 'interpolated':
      renameKey(density, 'argument', 'input');
      density.cell_size_xz = cellSize.xz;
      density.cell_size_y = cellSize.y;
      break;
    case 'cache_once':
    case 'cache_2d':
    case 'cache_all_in_cell':
      density.type = 'minecraft:cache';
      renameKey(density, 'argument', 'input');
      break;
    case 'flat_cache':
      density.type = 'minecraft:cache';
      renameKey(density, 'argument', 'input');
      if (density.input !== undefined) density.input = atBottom(density.input);
      break;
    case 'shift':
    case 'shift_a':
    case 'shift_b':
      renameKey(density, 'argument', 'noise');
      break;
    case 'shifted_noise':
      density.type = 'minecraft:noise';
      for (const shift of ['shift_x', 'shift_y', 'shift_z']) {
        if (density[shift] === 0) delete density[shift];
      }
      break;
    case 'y_clamped_gradient':
      replaceProperties(density, [
        ['type', 'minecraft:gradient'],
        ['axis', 'y'],
        ['from_coordinate', density.from_y],
        ['to_coordinate', density.to_y],
        ['from_value', density.from_value],
        ['to_value', density.to_value],
      ]);
      break;
    case 'end_islands':
      return {
        type: 'minecraft:cache',
        input: {
          type: 'minecraft:max',
          left: structuredClone(END_MAIN_ISLAND),
          right: { type: 'minecraft:end_outer_islands' },
        },
      };
  }
}

/** `flat_cache` used to evaluate its argument at height 0. */
function atBottom(input: DataValue): DataValue {
  return { type: 'minecraft:slice', axis: 'y', coordinate: 0, input };
}

/** Whether the result of a conversion depends on the cell size. */
export function usesInterpolation(value: DataValue): boolean {
  let found = false;
  visitObjects(value, (object) => {
    if (isSameId(object.type, 'interpolated')) found = true;
  });
  return found;
}
