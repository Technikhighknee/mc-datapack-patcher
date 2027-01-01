import {
  type Change,
  isObject,
  parseStructuredArgument,
  renderStructuredArgument,
  type,
  updateCommands,
  withoutDefaultNamespace,
} from '#patch-api';

/** The default rotation of these blocks changed from 0 to 8, so it has to be written now. */
const OLD_ROTATION = '0';

const COLORS =
  'white orange magenta light_blue yellow lime pink gray light_gray cyan purple blue brown green red black';
const WOODS =
  'oak spruce birch jungle acacia cherry dark_oak pale_oak mangrove bamboo crimson warped';
const ROTATING_BLOCKS = [
  ...COLORS.split(' ').map((color) => `${color}_banner`),
  ...WOODS.split(' ').flatMap((wood) => [`${wood}_sign`, `${wood}_hanging_sign`]),
];

function isRotatingBlock(id: unknown): boolean {
  return typeof id === 'string' && ROTATING_BLOCKS.includes(withoutDefaultNamespace(id));
}

/** The index of the block argument. Other arguments only filter blocks. */
const BLOCK_ARGUMENTS: Record<string, number> = { setblock: 3, fill: 6 };

export const keepRotationInData: Change = {
  title: 'Banners and signs have a different default rotation, so the previous one is written',
  at: type('BlockState'),
  update: (state, { isPattern }) => {
    if (isPattern || !isRotatingBlock(state.Name)) return;
    const properties = isObject(state.Properties) ? state.Properties : {};
    properties.rotation ??= OLD_ROTATION;
    state.Properties = properties;
  },
  mentions: ROTATING_BLOCKS,
};

export const keepRotationInCommands = updateCommands({
  title: 'Keep the default rotation of banners and signs that commands place',
  commands: Object.keys(BLOCK_ARGUMENTS),
  update: ({ name, args }) => {
    const index = BLOCK_ARGUMENTS[withoutDefaultNamespace(name)]!;
    const argument = args[index];
    if (argument !== undefined) args[index] = addRotation(argument);
  },
});

function addRotation(argument: string): string {
  const block = parseStructuredArgument(argument);
  if (!isRotatingBlock(block.head)) return argument;
  const states = block.brackets ?? [];
  if (states.some((state) => state.key.trim() === 'rotation')) return argument;
  states.push({
    separator: states.length > 0 ? ',' : '',
    key: 'rotation',
    operator: '=',
    value: OLD_ROTATION,
  });
  return renderStructuredArgument({ ...block, brackets: states });
}
