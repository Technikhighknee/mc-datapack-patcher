import {
  type Command,
  type DataObject,
  isObject,
  isSameId,
  parseStructuredArgument,
  type Reporter,
  renameKey,
  renderStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';

const WALL = /^(?:minecraft:)?[a-z_]+_wall$/;
const SIDES = ['north', 'east', 'south', 'west'];

const AMBIGUOUS_WALL =
  'The connections of walls are `none`, `low` or `tall` now, so the condition `true` has no single equivalent. Check for `low` and `tall` separately.';

/** Vertical jigsaw blocks also have a horizontal direction. These are Minecraft's own choices. */
const ORIENTATIONS: Record<string, string> = {
  up: 'up_north',
  down: 'down_south',
  north: 'north_up',
  east: 'east_up',
  south: 'south_up',
  west: 'west_up',
};

/** Converts block states in commands such as `setblock ~ ~ ~ jigsaw[facing=up]`. */
export function convertBlockArguments(command: Command, { report }: { report: Reporter }): void {
  const { args } = command;
  const convert = (index: number, isCondition: boolean) => {
    if (args[index] !== undefined) args[index] = convertBlock(args[index], isCondition, report);
  };
  switch (withoutDefaultNamespace(command.name)) {
    case 'setblock':
      convert(3, false);
      break;
    case 'fill':
      convert(6, false);
      if (args[7] === 'replace') convert(8, true);
      break;
    case 'clone':
      if (args[9] === 'filtered') convert(10, true);
      break;
    case 'particle':
      convert(1, false);
      break;
    case 'execute':
      args.forEach((argument, index) => {
        const isTest = args[index - 1] === 'if' || args[index - 1] === 'unless';
        if (argument === 'block' && isTest) convert(index + 4, true);
      });
      break;
  }
}

function convertBlock(argument: string, isCondition: boolean, report: Reporter): string {
  const block = parseStructuredArgument(argument);
  const isJigsaw = isSameId(block.head, 'jigsaw');
  if (!isJigsaw && !WALL.test(block.head)) return argument;
  for (const entry of block.brackets ?? []) {
    const property = entry.key.trim();
    const value = entry.value.trim();
    if (isJigsaw && property === 'facing') {
      entry.key = 'orientation';
      entry.value = ORIENTATIONS[value] ?? value;
    } else if (!isJigsaw && SIDES.includes(property)) {
      entry.value = convertConnection(value, isCondition, report);
    }
  }
  return renderStructuredArgument(block);
}

function convertConnection(value: string, isCondition: boolean, report: Reporter): string {
  if (value === 'false') return 'none';
  if (value !== 'true') return value;
  if (!isCondition) return 'low';
  report.unsupported(AMBIGUOUS_WALL);
  return value;
}

/** Converts block states in data, e.g. `{Name:"minecraft:jigsaw",Properties:{facing:"up"}}`. */
export function convertBlockState(compound: DataObject): void {
  const { Name, Properties } = compound;
  if (typeof Name !== 'string' || !isObject(Properties)) return;
  if (isSameId(Name, 'jigsaw') && typeof Properties.facing === 'string') {
    Properties.facing = ORIENTATIONS[Properties.facing] ?? Properties.facing;
    renameKey(Properties, 'facing', 'orientation');
  }
  if (!WALL.test(Name)) return;
  for (const side of SIDES) {
    if (Properties[side] === 'true') Properties[side] = 'low';
    if (Properties[side] === 'false') Properties[side] = 'none';
  }
}

/** The connection of a jigsaw block consists of a name and a target now. */
export function convertJigsawData(compound: DataObject): void {
  if (typeof compound.target_pool === 'string') renameKey(compound, 'target_pool', 'pool');
  const connection = compound.attachement_type;
  if (typeof connection !== 'string') return;
  renameKey(compound, 'attachement_type', 'name');
  compound.target = connection;
}

/** Converts `{ "block": "cobblestone_wall", "properties": { "north": "true" } }`. */
export function convertBlockCondition(
  condition: DataObject,
  { report }: { report: Reporter },
): void {
  const { block } = condition;
  if (typeof block !== 'string') return;
  for (const states of [condition.properties, condition.state]) {
    if (!isObject(states)) continue;
    if (isSameId(block, 'jigsaw') && typeof states.facing === 'string') {
      states.facing = ORIENTATIONS[states.facing] ?? states.facing;
      renameKey(states, 'facing', 'orientation');
    }
    if (!WALL.test(block)) continue;
    for (const side of SIDES) {
      const value = states[side];
      if (value !== undefined) states[side] = convertConnection(String(value), true, report);
    }
  }
}
