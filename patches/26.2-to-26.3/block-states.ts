import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  renameKey,
  withoutDefaultNamespace,
} from '#patch-api';

/** The properties that hold a block state in entities, block entities and particles. */
const BLOCK_STATE_KEYS = [
  'BlockState',
  'DisplayState',
  'blockState',
  'block_state',
  'carriedBlockState',
  'inBlockState',
];

const BLOCK_STATE_PATH = new RegExp(
  `\\b((?:${BLOCK_STATE_KEYS.join('|')})\\.)(Name|Properties)\\b`,
  'g',
);

const PROVIDER_TYPES: Record<string, string> = {
  dual_noise_provider: 'minecraft:dual_noise',
  noise_provider: 'minecraft:noise',
  noise_threshold_provider: 'minecraft:noise_threshold',
  randomized_int_state_provider: 'minecraft:randomized_int',
  rotated_block_provider: 'minecraft:rotated',
  rule_based_state_provider: 'minecraft:rule_based',
  simple_state_provider: 'minecraft:simple',
  weighted_state_provider: 'minecraft:weighted',
};

/** Converts block states and block state providers in resources where only these use `Name`. */
export function convertBlockStateOrProvider(object: DataObject): void {
  if (typeof object.Name === 'string') renameBlockStateFields(object);
  if (typeof object.type === 'string') {
    object.type = PROVIDER_TYPES[withoutDefaultNamespace(object.type)] ?? object.type;
  }
}

/** Converts block states in data that may also contain custom data with a property `Name`. */
export function convertNamedBlockStates(owner: DataObject): void {
  for (const key of BLOCK_STATE_KEYS) {
    const state = owner[key];
    if (isObject(state)) renameBlockStateFields(state);
  }
}

export function convertBlockStatePaths(command: Command): void {
  command.args = command.args.map((argument, index) =>
    index < command.freeTextStart ? argument.replace(BLOCK_STATE_PATH, renamePathField) : argument,
  );
}

function renamePathField(_: string, parent: string, field: string): string {
  return parent + (field === 'Name' ? 'id' : 'properties');
}

function renameBlockStateFields(state: DataObject): DataValue {
  renameKey(state, 'Name', 'id');
  renameKey(state, 'Properties', 'properties');
  return state;
}
