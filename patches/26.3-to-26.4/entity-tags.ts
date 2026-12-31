import {
  createIdMapper,
  customOperation,
  type DataValue,
  moveResources,
  type Operation,
  updateCommands,
  updateObjects,
} from '#patch-api';

const SPLIT_TAG = 'minecraft:ignores_poison_and_regen';
const SPLIT_INTO = ['minecraft:immune_to_poison', 'minecraft:immune_to_regeneration'];

const renameTag = createIdMapper({
  freeze_immune_entity_types: 'immune_to_freezing',
  // In vanilla, only this part still has the content of the old tag.
  ignores_poison_and_regen: 'immune_to_regeneration',
});

export const convertEntityTags: Operation[] = [
  moveResources('tags/entity_type', {
    'minecraft:freeze_immune_entity_types': 'minecraft:immune_to_freezing',
  }),
  customOperation('Split the entity tag `ignores_poison_and_regen`', (context) => {
    for (const { id, path } of context.resources('tags/entity_type')) {
      if (id !== SPLIT_TAG) continue;
      const text = context.readText(path);
      for (const tag of SPLIT_INTO) {
        const destination = path.replace(toPath(SPLIT_TAG), toPath(tag));
        if (!context.exists(destination)) context.writeText(destination, text);
      }
      context.delete(path);
    }
  }),
  updateObjects({
    title: 'Rename the entity tags `freeze_immune_entity_types` and `ignores_poison_and_regen`',
    in: undefined,
    update: (object) => {
      for (const [key, value] of Object.entries(object)) {
        if (value !== undefined) object[key] = renameReference(value);
      }
    },
  }),
  updateCommands({
    title: 'Rename these entity tags in commands',
    update: (command) => {
      command.args = command.args.map((argument, index) =>
        index < command.freeTextStart ? renameReferencesInText(argument) : argument,
      );
    },
  }),
];

function renameReference(value: DataValue): DataValue {
  if (Array.isArray(value)) return value.map(renameReference);
  return typeof value === 'string' && /^#[a-z0-9_:]+$/.test(value)
    ? renameReferencesInText(value)
    : value;
}

function renameReferencesInText(text: string): string {
  return text.replace(
    /#((?:minecraft:)?[a-z_]+)(?![a-z0-9_./:-])/g,
    (match, tag: string) => `#${renameTag(tag) ?? match.slice(1)}`,
  );
}

function toPath(id: string): string {
  return id.replace('minecraft:', '/');
}
