import {
  argument,
  type Change,
  type Command,
  type DataObject,
  isObject,
  isSameId,
  parseStructuredArgument,
  renameKey,
  renderStructuredArgument,
  type,
  type Usage,
} from '#patch-api';

const WALL = /^(?:(?:minecraft:)?[a-z_]+_wall|#(?:minecraft:)?walls)$/;
const SIDES = ['north', 'east', 'south', 'west'];
const MENTIONS = ['jigsaw', 'walls', ...SIDES];

const AMBIGUOUS_WALL =
  'The connections of walls are `none`, `low` or `tall` now, so the condition `true` has no single equivalent here. Check for `low` and `tall` separately.';

/** Vertical jigsaw blocks also have a horizontal direction. These are Minecraft's own choices. */
const ORIENTATIONS: Record<string, string> = {
  up: 'up_north',
  down: 'down_south',
  north: 'north_up',
  east: 'east_up',
  south: 'south_up',
  west: 'west_up',
};

export const blockChanges: Change[] = [
  {
    title: 'Walls have `low` and `tall` sides, and jigsaw blocks have an `orientation`',
    at: argument('block_state'),
    rewrite: (block, usage) => convertBlock(block, false, usage),
    mentions: MENTIONS,
  },
  {
    title: 'Conditions for walls and jigsaw blocks check the new properties',
    at: argument('block_predicate'),
    rewrite: (block, usage) => convertBlock(block, true, usage),
    mentions: MENTIONS,
  },
  {
    title: 'Walls and jigsaw blocks in data have new properties',
    at: type('BlockState'),
    update: ({ Name, Properties }, usage) => {
      if (typeof Name !== 'string' || !isObject(Properties)) return;
      convertStates(Name, Properties, (value) => {
        if (value === 'true' && usage.isPattern) usage.report.unsupported(AMBIGUOUS_WALL);
        return value === 'true' && !usage.isPattern ? 'low' : value;
      });
    },
    mentions: MENTIONS,
  },
  {
    title:
      'Loot tables, predicates and triggers check the new properties of walls and jigsaw blocks',
    at: [type('BlockStateProperty'), type('BlockPredicate'), type('BlockStateConditions')],
    update: ({ block, properties, state }) => {
      if (typeof block !== 'string') return;
      for (const states of [properties, state]) {
        // The values have an order, so a range means every connection.
        if (isObject(states)) {
          convertStates(block, states, (value) => (value === 'true' ? { min: 'low' } : value));
        }
      }
    },
    mentions: MENTIONS,
  },
  {
    title: 'Jigsaw blocks have a `name` and a `target` instead of an `attachement_type`',
    at: type('Jigsaw'),
    update: (jigsaw) => {
      if (typeof jigsaw.target_pool === 'string') renameKey(jigsaw, 'target_pool', 'pool');
      const connection = jigsaw.attachement_type;
      if (typeof connection !== 'string') return;
      renameKey(jigsaw, 'attachement_type', 'name');
      jigsaw.target = connection;
    },
    paths: { attachement_type: { path: 'name' }, target_pool: { path: 'pool' } },
    mentions: ['target_pool', 'attachement_type'],
  },
];

function convertStates(
  block: string,
  states: DataObject,
  convertConnection: (value: string) => DataObject | string,
): void {
  if (isSameId(block, 'jigsaw') && typeof states.facing === 'string') {
    states.facing = ORIENTATIONS[states.facing] ?? states.facing;
    renameKey(states, 'facing', 'orientation');
  }
  if (!WALL.test(block)) return;
  for (const side of SIDES) {
    const value = states[side];
    if (value === undefined || isObject(value)) continue;
    states[side] = String(value) === 'false' ? 'none' : convertConnection(String(value));
  }
}

function convertBlock(text: string, isCondition: boolean, { report }: Usage): string {
  const block = parseStructuredArgument(text);
  if (!isSameId(block.head, 'jigsaw') && !WALL.test(block.head)) return text;
  for (const entry of block.brackets ?? []) {
    const states: DataObject = { [entry.key.trim()]: entry.value.trim() };
    convertStates(block.head, states, (value) => {
      if (value !== 'true') return value;
      if (isCondition) report.unsupported(AMBIGUOUS_WALL);
      return isCondition ? value : 'low';
    });
    const [key, value] = Object.entries(states)[0]!;
    if (key !== entry.key.trim()) entry.key = key;
    if (value !== entry.value.trim()) entry.value = String(value);
  }
  return renderStructuredArgument(block);
}

const TEST_LENGTH = 6;

/** Splits `if block ~ ~ ~ stone_wall[north=true]`, because it means `low` or `tall` now. */
export function splitWallConditions(command: Command): void {
  const { args } = command;
  command.args = args.flatMap((argument, index) => {
    const start = [0, 1, 2, 3, 4, 5].find(
      (offset) =>
        /^(?:if|unless)$/.test(args[index - offset] ?? '') && args[index - offset + 1] === 'block',
    );
    if (start === undefined) return [argument];
    const test = args.slice(index - start, index - start + TEST_LENGTH);
    const replacement = splitWallCondition(test);
    if (!replacement) return [argument];
    return start === 0 ? replacement : [];
  });
}

function splitWallCondition(test: string[]): string[] | undefined {
  if (test.length < TEST_LENGTH) return undefined;
  const block = parseStructuredArgument(test.at(-1)!);
  const isConnected = ({ key, value }: { key: string; value: string }) =>
    SIDES.includes(key.trim()) && value.trim() === 'true';
  const brackets = block.brackets ?? [];
  const sides = brackets.filter(isConnected).map(({ key }) => key.trim());
  if (!WALL.test(block.head) || sides.length === 0) return undefined;
  const others = brackets.filter((entry) => !isConnected(entry));
  const position = test.slice(1, -1);
  const check = (kind: string, states: [string, string][]) => {
    const added = states.map(([key, value]) => ({ separator: ',', key, operator: '=', value }));
    const entries = [...others, ...added].map((entry, index) => ({
      ...entry,
      separator: index === 0 ? '' : ',',
    }));
    const text = renderStructuredArgument({
      ...block,
      brackets: entries.length > 0 ? entries : undefined,
    });
    return [kind, ...position, text];
  };
  if (test[0] === 'if') {
    return [...check('if', []), ...sides.flatMap((side) => check('unless', [[side, 'none']]))];
  }
  const combinations = sides.reduce<[string, string][][]>(
    (list, side) =>
      list.flatMap((states) =>
        ['low', 'tall'].map((value): [string, string][] => [...states, [side, value]]),
      ),
    [[]],
  );
  return combinations.flatMap((states) => check('unless', states));
}
