import {
  customOperation,
  type DataValue,
  moveResources,
  type Operation,
  updateCommands,
  updateJson,
  visitObjects,
} from '#patch-api';

const OLD_TAG = 'minecraft:concrete_powder';
const NEW_TAG = 'minecraft:concrete_powders';
const REFERENCE = /(?<=#)(?:minecraft:)?concrete_powder(?![a-z0-9_./:-])/g;

const updateReferences: Operation[] = [
  updateJson({
    title: 'Update the tag in JSON files',
    in: undefined,
    update: (json) => mapStrings(json, (text) => (/^#\S+$/.test(text) ? renameTag(text) : text)),
  }),
  updateCommands({
    title: 'Update the tag in commands',
    update: (command) => {
      command.args = command.args.map((argument, index) =>
        index < command.freeTextStart ? renameTag(argument) : argument,
      );
    },
  }),
];

/** Renames the vanilla block tag, including files of the datapack that extend it. */
export const renameConcretePowderTag: Operation[] = [
  moveResources('tags/block', { [OLD_TAG]: NEW_TAG }),
  customOperation(
    'Rename references to the block tag `#concrete_powder` to `#concrete_powders`',
    (context) => {
      // Vanilla had no item tag with this name, so only datapacks that define one can refer to it.
      const itemTag = context.resources('tags/item').find((file) => file.id === OLD_TAG);
      if (itemTag) {
        context
          .reportAt(itemTag.path)
          .unsupported(
            'The block tag `#minecraft:concrete_powder` was renamed to `#minecraft:concrete_powders`. This item tag has the same name, so references to the block tag must be updated manually.',
          );
        return;
      }
      for (const operation of updateReferences) operation.apply(context);
    },
  ),
];

function renameTag(text: string): string {
  return text.replace(REFERENCE, (id) =>
    id.includes(':') ? NEW_TAG : NEW_TAG.replace('minecraft:', ''),
  );
}

function mapStrings(value: DataValue, transform: (text: string) => string): DataValue {
  if (typeof value === 'string') return transform(value);
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, transform));
  return visitObjects(value, (object) => {
    for (const [key, child] of Object.entries(object)) {
      if (child !== undefined && (typeof child === 'string' || Array.isArray(child))) {
        object[key] = mapStrings(child, transform);
      }
    }
  });
}
