import {
  type DataObject,
  isObject,
  type Operation,
  parseStructuredArgument,
  renderStructuredArgument,
  updateCommandData,
  updateCommands,
  updateObjects,
  withoutDefaultNamespace,
} from '#patch-api';

/** The default rotation of these blocks changed from 0 to 8, so it has to be written now. */
const OLD_ROTATION = '0';

const COLORS =
  'white|orange|magenta|light_blue|yellow|lime|pink|gray|light_gray|cyan|purple|blue|brown|green|red|black';
const WOODS =
  'oak|spruce|birch|jungle|acacia|cherry|dark_oak|pale_oak|mangrove|bamboo|crimson|warped';
const ROTATING_BLOCK = new RegExp(`^(?:(?:${COLORS})_banner|(?:${WOODS})(?:_hanging)?_sign)$`);

function isRotatingBlock(id: unknown): boolean {
  return typeof id === 'string' && ROTATING_BLOCK.test(withoutDefaultNamespace(id));
}

/** The properties of entities and block entities that hold a block state. */
const BLOCK_STATE_PROPERTIES = [
  'BlockState',
  'block_state',
  'blockState',
  'carriedBlockState',
  'DisplayState',
];

/** The index of the block argument. Other arguments only filter blocks. */
const BLOCK_ARGUMENTS: Record<string, number> = { setblock: 3, fill: 6 };

export const keepDefaultRotation: Operation[] = [
  updateCommands({
    title: 'Keep the default rotation of banners and signs that commands place',
    commands: Object.keys(BLOCK_ARGUMENTS),
    update: ({ name, args }) => {
      const index = BLOCK_ARGUMENTS[withoutDefaultNamespace(name)]!;
      const argument = args[index];
      if (argument !== undefined) args[index] = addRotation(argument);
    },
  }),
  updateCommandData({
    title: 'Keep the default rotation of banners and signs in entity data',
    update: (compound) => {
      for (const property of BLOCK_STATE_PROPERTIES) addRotationToState(compound[property]);
    },
  }),
  updateObjects({
    title: 'Keep the default rotation of banners and signs in world generation',
    in: [
      'worldgen/configured_feature',
      'worldgen/placed_feature',
      'worldgen/noise_settings',
      'worldgen/processor_list',
    ],
    update: addRotationToState,
  }),
];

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

function addRotationToState(state: unknown): void {
  if (!isObject(state as DataObject)) return;
  const { Name, Properties } = state as DataObject;
  if (!isRotatingBlock(Name)) return;
  const properties = isObject(Properties) ? Properties : {};
  properties.rotation ??= OLD_ROTATION;
  (state as DataObject).Properties = properties;
}
