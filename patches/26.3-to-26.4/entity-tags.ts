import { type Change, customOperation, reference } from '#patch-api';

const SPLIT_TAG = 'minecraft:ignores_poison_and_regen';
const IMMUNE_TO_POISON = 'minecraft:immune_to_poison';

export const entityTagChange: Change = {
  title: 'The entity tags `freeze_immune_entity_types` and `ignores_poison_and_regen` were renamed',
  at: reference('tags/entity_type'),
  rename: {
    freeze_immune_entity_types: 'immune_to_freezing',
    // In vanilla, only this one of its two successors still has the content of the old tag.
    ignores_poison_and_regen: 'immune_to_regeneration',
  },
};

/** Runs first, because the original file becomes `immune_to_regeneration`. */
export const copyImmunityToPoison = customOperation(
  'Copy the entity tag `ignores_poison_and_regen` to `immune_to_poison`',
  (context) => {
    for (const { id, path } of context.resources('tags/entity_type')) {
      if (id !== SPLIT_TAG) continue;
      const copy = path.replace(toPath(SPLIT_TAG), toPath(IMMUNE_TO_POISON));
      if (!context.exists(copy)) context.writeText(copy, context.readText(path));
    }
  },
);

function toPath(id: string): string {
  return id.replace('minecraft:', '/');
}
