import { customOperation, type DataValue, isObject, updateJson } from '#patch-api';

/** Causes of damage that had to share a damage type before. */
const SPLIT_DAMAGE_TYPES: Record<string, string> = {
  // The world border
  'minecraft:in_wall': 'minecraft:outside_border',
  // The command `/kill`
  'minecraft:out_of_world': 'minecraft:generic_kill',
};

export const extendDamageTypeTags = updateJson({
  title: 'Add `generic_kill` and `outside_border` to damage type tags',
  in: 'tags/damage_type',
  update: addSplitDamageTypes,
});

export const copySplitDamageTypes = customOperation(
  'Apply changes of the damage types `in_wall` and `out_of_world` to those that were split off',
  (context) => {
    for (const { id, path } of context.resources('damage_type')) {
      const newType = SPLIT_DAMAGE_TYPES[id];
      if (!newType) continue;
      const copy = path.replace(toPath(id), toPath(newType));
      if (!context.exists(copy)) context.writeText(copy, context.readText(path));
    }
  },
);

/** Tags must include the new damage types to keep covering the same causes. */
function addSplitDamageTypes(tag: DataValue): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  const ids = tag.values.map((entry) => (isObject(entry) ? entry.id : entry));
  for (const [oldType, newType] of Object.entries(SPLIT_DAMAGE_TYPES)) {
    const isIncluded = ids.includes(oldType) || ids.includes(oldType.replace('minecraft:', ''));
    if (isIncluded && !ids.includes(newType)) tag.values.push(newType);
  }
}

function toPath(id: string): string {
  return id.replace('minecraft:', '/');
}
