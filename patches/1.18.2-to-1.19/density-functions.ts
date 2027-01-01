import { asNumber, type DataObject, type DataValue, isObject, visitObjects } from '#patch-api';

/** The parts of noise settings that density functions used implicitly before. */
export interface TerrainSettings {
  minY: number;
  height: number;
  /** Width and height of the cells between which the terrain is interpolated. */
  cellWidth: number;
  cellHeight: number;
  sampling: DataObject;
  topSlide: Slide;
  bottomSlide: Slide;
  terrainShaper: DataObject;
}

interface Slide {
  target: number;
  size: number;
  offset: number;
}

export function readTerrainSettings(noise: DataObject): TerrainSettings {
  return {
    minY: asNumber(noise.min_y) ?? 0,
    height: asNumber(noise.height) ?? 0,
    cellWidth: (asNumber(noise.size_horizontal) ?? 1) * 4,
    cellHeight: (asNumber(noise.size_vertical) ?? 1) * 4,
    sampling: isObject(noise.sampling) ? noise.sampling : {},
    topSlide: readSlide(noise.top_slide),
    bottomSlide: readSlide(noise.bottom_slide),
    terrainShaper: isObject(noise.terrain_shaper) ? noise.terrain_shaper : {},
  };
}

function readSlide(slide: DataValue | undefined): Slide {
  const { target, size, offset } = isObject(slide) ? slide : {};
  return {
    target: asNumber(target) ?? 0,
    size: asNumber(size) ?? 0,
    offset: asNumber(offset) ?? 0,
  };
}

/** Function types whose result depends on the noise settings that use them. */
export function dependsOnSettings(definition: DataValue): boolean {
  let isDependent = false;
  visitObjects(structuredClone(definition), ({ type }) => {
    if (typeof type === 'string') {
      isDependent ||= /^(?:minecraft:)?(?:slide|old_blended_noise|terrain_shaper_spline)$/.test(
        type,
      );
    }
  });
  return isDependent;
}

/** Makes everything explicit that a density function took from the noise settings. */
export function convertDensityFunction(
  definition: DataValue,
  settings: TerrainSettings,
): DataValue {
  return visitObjects(definition, (node) => {
    switch (typeof node.type === 'string' ? node.type.replace(/^minecraft:/, '') : '') {
      case 'slide':
        return slide(node.argument ?? 0, settings);
      case 'old_blended_noise':
        return blendedNoise(settings);
      case 'terrain_shaper_spline':
        return terrainSpline(node, settings);
      case 'spline':
        return clampedSpline(node);
      default:
        return undefined;
    }
  });
}

/** The slides and the clamping that the game applied to the initial density. */
export function convertInitialDensity(density: DataValue, settings: TerrainSettings): DataValue {
  const clamped = { type: 'minecraft:clamp', input: add(-0.703125, density), min: -64, max: 64 };
  return slide(clamped, settings);
}

/** Moves the density towards a target near the top and the bottom of the world. */
function slide(density: DataValue, settings: TerrainSettings): DataValue {
  const { minY, height, cellHeight, topSlide, bottomSlide } = settings;
  const top = minY + height - topSlide.offset * cellHeight;
  const bottom = minY + bottomSlide.offset * cellHeight;
  let result = density;
  if (topSlide.size > 0) {
    const start = top - topSlide.size * cellHeight;
    result = moveTowards(topSlide.target, result, gradient(start, top, 1, 0));
  }
  if (bottomSlide.size > 0) {
    const end = bottom + bottomSlide.size * cellHeight;
    result = moveTowards(bottomSlide.target, result, gradient(bottom, end, 0, 1));
  }
  return result;
}

/** `target + factor * (density - target)` */
function moveTowards(target: number, density: DataValue, factor: DataObject): DataObject {
  return add(target, multiply(factor, add(-target, density)));
}

function gradient(fromY: number, toY: number, fromValue: number, toValue: number): DataObject {
  return {
    type: 'minecraft:y_clamped_gradient',
    from_y: fromY,
    to_y: toY,
    from_value: fromValue,
    to_value: toValue,
  };
}

/** The game did not limit the height of cells to this number of blocks before. */
export const MAX_SMEAR = 8;

/** The scale was relative to cells before and is relative to blocks now. */
function blendedNoise({ sampling, cellWidth, cellHeight }: TerrainSettings): DataObject {
  return {
    type: 'minecraft:old_blended_noise',
    xz_scale: (asNumber(sampling.xz_scale) ?? 1) / cellWidth,
    y_scale: (asNumber(sampling.y_scale) ?? 1) / cellHeight,
    xz_factor: sampling.xz_factor ?? 80,
    y_factor: sampling.y_factor ?? 160,
    smear_scale_multiplier: Math.min(cellHeight, MAX_SMEAR),
  };
}

/** The game added this to the offset of every terrain shaper. */
const TERRAIN_OFFSET = -0.50375;

function terrainSpline(node: DataObject, { terrainShaper }: TerrainSettings): DataValue {
  const name = String(node.spline);
  const shaper = terrainShaper[name] ?? 0;
  const offset = name === 'offset' ? TERRAIN_OFFSET : 0;
  const min = asNumber(node.min_value) ?? 0;
  const max = asNumber(node.max_value) ?? 0;
  const constant = asNumber(shaper);
  if (constant !== undefined) return Math.min(Math.max(constant + offset, min), max);

  const spline = { type: 'minecraft:spline', spline: replaceCoordinates(shaper, node) };
  const input = offset === 0 ? spline : add(offset, spline);
  return { type: 'minecraft:clamp', input, min, max };
}

/** Terrain shapers named their coordinates. Splines refer to density functions instead. */
function replaceCoordinates(shaper: DataValue, node: DataObject): DataValue {
  const { continentalness = 0, erosion = 0, weirdness = 0 } = node;
  const coordinates: Record<string, DataValue> = {
    continents: continentalness,
    erosion,
    weirdness,
    ridges: foldRidges(weirdness),
  };
  return visitObjects(structuredClone(shaper), (point) => {
    if (typeof point.coordinate === 'string') {
      point.coordinate = coordinates[point.coordinate] ?? point.coordinate;
    }
  });
}

/** Turns weirdness into peaks and valleys: `-3 * (abs(abs(weirdness) - 2/3) - 1/3)` */
function foldRidges(weirdness: DataValue): DataValue {
  if (weirdness === 'minecraft:overworld/ridges') return 'minecraft:overworld/ridges_folded';
  return multiply(-3, add(-1 / 3, absolute(add(-2 / 3, absolute(weirdness)))));
}

function clampedSpline(node: DataObject): DataObject | undefined {
  const { min_value: min, max_value: max, ...spline } = node;
  if (min === undefined || max === undefined) return undefined;
  return { type: 'minecraft:clamp', input: spline, min, max };
}

function add(left: DataValue, right: DataValue): DataObject {
  return { type: 'minecraft:add', argument1: left, argument2: right };
}

function multiply(left: DataValue, right: DataValue): DataObject {
  return { type: 'minecraft:mul', argument1: left, argument2: right };
}

function absolute(argument: DataValue): DataObject {
  return { type: 'minecraft:abs', argument };
}
