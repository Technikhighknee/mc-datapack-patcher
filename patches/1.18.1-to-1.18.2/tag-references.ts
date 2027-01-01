import { type Change, type DataValue, type } from '#patch-api';

const addPrefix = (tag: DataValue) =>
  typeof tag === 'string' && !tag.startsWith('#') ? `#${tag}` : tag;
const TAG = { convert: addPrefix };

export const tagReferenceChanges: Change[] = [
  {
    title: 'The tags of geodes start with `#`',
    at: type('GeodeBlockSettings'),
    values: { cannot_replace: TAG, invalid_blocks: TAG },
  },
  {
    title: 'The `root_replaceable` tag of root systems starts with `#`',
    at: type('RootSystemConfig'),
    values: { root_replaceable: TAG },
  },
  {
    title: 'The `replaceable` tag of vegetation patches starts with `#`',
    at: type('VegetationPatchConfig'),
    values: { replaceable: TAG },
  },
  {
    title: 'The tag of protected blocks starts with `#`',
    at: type('ProtectedBlocks'),
    values: { value: TAG },
  },
  {
    title: 'The `infiniburn` tag of dimension types starts with `#`',
    at: type('DimensionType'),
    values: { infiniburn: TAG },
  },
];
