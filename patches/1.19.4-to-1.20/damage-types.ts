import { type DataValue, isObject, type PatchContext } from '#patch-api';

/** Causes of damage that had to share a damage type before. */
const SPLIT_DAMAGE_TYPES: Record<string, { newType: string; cause: string }> = {
  'minecraft:in_wall': { newType: 'minecraft:outside_border', cause: 'the world border' },
  'minecraft:out_of_world': { newType: 'minecraft:generic_kill', cause: 'the command `/kill`' },
};

/** Tags must include the new damage types to keep covering the same causes. */
export function addSplitDamageTypes(tag: DataValue): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  const ids = tag.values.map((entry) => (isObject(entry) ? entry.id : entry));
  for (const [oldType, { newType }] of Object.entries(SPLIT_DAMAGE_TYPES)) {
    const isIncluded = ids.includes(oldType) || ids.includes(oldType.replace('minecraft:', ''));
    if (isIncluded && !ids.includes(newType)) tag.values.push(newType);
  }
}

export function reportChangedDamageTypes(context: PatchContext): void {
  for (const { id, path } of context.resources('damage_type')) {
    const split = SPLIT_DAMAGE_TYPES[id];
    if (!split) continue;
    context
      .reportAt(path)
      .warning(
        `Damage by ${split.cause} now has the separate type \`${split.newType}\`. Copy this file if your changes should apply to it as well.`,
      );
  }
}
