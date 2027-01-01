import {
  asNumber,
  type Command,
  type CommandLocation,
  type DataValue,
  isObject,
  type PatchContext,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';

/** The coordinate scales of the dimension types of the game that are not 1. */
const VANILLA_SCALES: Record<string, number> = { the_nether: 8 };
const VANILLA_DIMENSIONS = ['overworld', 'the_nether', 'the_end'];

interface Dimension {
  id: string;
  /** Whether distances are longer than in the Overworld, as in the Nether. */
  isScaled: boolean;
}

/** All dimensions of the game and of the datapack. The Overworld is last. */
export function findDimensions(context: PatchContext): Dimension[] {
  const types = new Map<string, DataValue | undefined>(
    VANILLA_DIMENSIONS.map((name) => [name, name]),
  );
  const readFiles = (directory: string) =>
    context
      .resources(directory)
      .filter(({ path }) => path.endsWith('.json'))
      .map(({ id, path }) => ({ id: withoutDefaultNamespace(id), json: context.readJson(path) }));
  for (const { id, json } of readFiles('dimension')) {
    if (isObject(json)) types.set(id, json.type);
  }
  const scales = new Map(Object.entries(VANILLA_SCALES));
  for (const { id, json } of readFiles('dimension_type')) scales.set(id, scaleOf(json));
  return [...types]
    .map(([id, type]) => ({
      id: withNamespace(id),
      isScaled:
        (typeof type === 'string'
          ? (scales.get(withoutDefaultNamespace(type)) ?? 1)
          : scaleOf(type)) !== 1,
    }))
    .sort((left, right) => Number(isOverworld(left)) - Number(isOverworld(right)));
}

/**
 * All dimensions shared the world border of the Overworld, and now each has its own. Its center
 * was divided by the coordinate scale of the dimension, which `execute in` does as well.
 */
export function changeAllBorders(
  command: Command,
  { createFunction }: CommandLocation,
  dimensions: readonly Dimension[],
): void {
  const [action, x, z] = command.args;
  if (action === 'get') return;
  const commands = dimensions.map(({ id, isScaled }) =>
    action === 'center' && isScaled
      ? `execute in minecraft:overworld positioned ${x} ~ ${z} in ${id} run worldborder center ~ ~`
      : `execute in ${id} run ${command}`,
  );
  // The result of the command can be stored.
  const last = `return run ${commands.pop()}`;
  const call = createFunction([...commands, last]);
  command.name = 'function';
  command.args = [call];
}

function scaleOf(type: DataValue | undefined): number {
  return (isObject(type) && asNumber(type.coordinate_scale)) || 1;
}

function isOverworld({ id }: Dimension): boolean {
  return id === 'minecraft:overworld';
}
