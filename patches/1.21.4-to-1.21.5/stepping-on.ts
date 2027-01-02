import {
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  withoutDefaultNamespace,
} from '#patch-api';

/*
 * `stepping_on` also described the block at the feet of entities that fly, swim or fall, and now it
 * only accepts entities on the ground. For all others, it is the same as `location`. Measured with
 * eight conditions in eight situations on the servers of 1.21.4 and 1.21.5.
 */

/** Blocks on which nobody can stand, so that they only mattered above the ground. */
const PASSABLE =
  /^(?:(?:cave_|void_)?air|structure_void|water|lava|bubble_column|cobweb|(?:soul_)?fire|ladder|(?:.+_)?vines(?:_plant)?|vine|(?:short|tall)_grass|(?:large_)?fern|(?:tall_)?seagrass|kelp(?:_plant)?|sugar_cane|sweet_berry_bush|(?:nether|end)_portal|end_gateway|light)$/;

/** Converts a predicate that stays a single one. Returns `false` if it needs two of them. */
export function convertSteppingOn(predicate: DataObject): boolean {
  const { stepping_on: place, flags } = predicate;
  if (!isObject(place) || (isObject(flags) && flags.is_on_ground === true)) return true;
  if (Object.keys(place).length === 0) {
    delete predicate.stepping_on;
    return true;
  }
  const blocks = blocksOf(place);
  const passable = blocks.filter((id) => PASSABLE.test(withoutDefaultNamespace(id)));
  if (blocks.length > 0 && passable.length === 0) return true;
  const isNeverOnGround = blocks.length > 0 && passable.length === blocks.length;
  if (!isNeverOnGround && !(isObject(flags) && flags.is_on_ground === false)) return false;
  const converted = aboveGround(predicate);
  if (!converted) return false;
  predicate.location = converted.location!;
  predicate.flags = converted.flags!;
  delete predicate.stepping_on;
  return true;
}

/** One predicate for entities on the ground, and one for all others. */
export function separateSteppingOn(predicate: DataObject): DataObject[] | undefined {
  if (convertSteppingOn(cloneData(predicate) as DataObject)) return undefined;
  const other = aboveGround(predicate);
  if (!other) return undefined;
  const flags = isObject(predicate.flags) ? predicate.flags : {};
  return [{ ...predicate, flags: { ...flags, is_on_ground: true } }, other];
}

/** Undefined if the predicate already has another condition for the same property of a place. */
function aboveGround(predicate: DataObject): DataObject | undefined {
  const { stepping_on: place, ...others } = cloneData(predicate) as DataObject;
  if (!isObject(place)) return undefined;
  const location = isObject(others.location) ? others.location : {};
  if (Object.keys(place).some((key) => key in location)) return undefined;
  const flags = isObject(others.flags) ? others.flags : {};
  return {
    ...others,
    location: { ...location, ...place },
    flags: { ...flags, is_on_ground: false },
  };
}

function blocksOf({ block }: DataObject): string[] {
  const blocks: DataValue | undefined = isObject(block) ? block.blocks : undefined;
  return (Array.isArray(blocks) ? blocks : [blocks]).filter((id) => typeof id === 'string');
}
