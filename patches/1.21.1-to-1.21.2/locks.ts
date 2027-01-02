import type { Change, DataObject, DataValue } from '#patch-api';
import { components, type } from '#patch-api';

const ADVICE =
  'The lock of a container is now an item predicate in `lock`, such as `{components:{"minecraft:custom_name":\'"Key"\'}}`, instead of the name of the key in `Lock`.';

export const LOCK_CHANGES: Change[] = [
  {
    title: 'Containers describe the item that opens them in `lock` instead of its name in `Lock`',
    at: type('Lockable'),
    values: {
      Lock: {
        convert: describeKey,
        path: 'components."minecraft:custom_name"',
        isText: true,
        advice: ADVICE,
      },
    },
    rename: { Lock: 'lock' },
  },
  {
    title: 'The component `lock` describes the item that opens a container',
    at: components(),
    values: {
      lock: {
        convert: (name) => (typeof name === 'string' ? describeKey(name) : name),
        advice: ADVICE,
      },
    },
  },
];

/** Names are text components, which are written as JSON in this version. No name means no lock. */
function describeKey(name: DataValue): DataObject {
  return name === '' ? {} : { components: { 'minecraft:custom_name': JSON.stringify(name) } };
}
