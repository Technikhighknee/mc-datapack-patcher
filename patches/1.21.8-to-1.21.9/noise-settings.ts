import { asNumber, type DataObject, type DataValue, isObject, type Reporter } from '#patch-api';

/** The density above which the game used to assume the surface. */
const SURFACE_DENSITY = 0.390625;

/**
 * The game used to search the surface from the top to the bottom of the world. This is now the
 * task of the density function, so `find_top_surface` repeats the same search.
 */
export function convertInitialDensity(
  settings: DataObject,
  { report }: { report: Reporter },
): void {
  const { noise, noise_router: router } = settings;
  if (!isObject(router) || router.initial_density_without_jaggedness === undefined) return;
  const density = router.initial_density_without_jaggedness;
  const minY = isObject(noise) ? asNumber(noise.min_y) : undefined;
  const height = isObject(noise) ? asNumber(noise.height) : undefined;
  const verticalSize = isObject(noise) ? asNumber(noise.size_vertical) : undefined;
  if (minY === undefined || height === undefined || verticalSize === undefined) {
    report.unsupported(
      'The field `initial_density_without_jaggedness` was replaced with `preliminary_surface_level` and cannot be converted because `noise` is incomplete.',
    );
    return;
  }

  delete router.initial_density_without_jaggedness;
  const constant = asNumber(density);
  if (constant === undefined) {
    router.preliminary_surface_level = {
      type: 'minecraft:find_top_surface',
      cell_height: verticalSize * 4,
      density: { type: 'minecraft:add', argument1: -SURFACE_DENSITY, argument2: density },
      lower_bound: minY,
      upper_bound: minY + height,
    };
    return;
  }
  const hasSurface = constant > SURFACE_DENSITY;
  router.preliminary_surface_level = hasSurface ? minY + height : minY;
  if (!hasSurface && usesPreliminarySurface(settings.surface_rule)) {
    report.warning(
      'These noise settings have no preliminary surface. The surface rule `above_preliminary_surface` used to never apply in this case and now always applies. Check the surface rules.',
    );
  }
}

function usesPreliminarySurface(rule: DataValue | undefined): boolean {
  if (Array.isArray(rule)) return rule.some(usesPreliminarySurface);
  if (!isObject(rule)) return false;
  return (
    /^(?:minecraft:)?above_preliminary_surface$/.test(String(rule.type)) ||
    Object.values(rule).some(usesPreliminarySurface)
  );
}
