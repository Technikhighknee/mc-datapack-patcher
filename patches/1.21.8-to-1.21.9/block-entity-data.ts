import { type ItemComponents, isKnownId, isObject, type Usage } from '#patch-api';

/** The game ignored this component if its type was unknown, and now rejects the whole item. */
export function removeUnknownBlockEntity(components: ItemComponents, usage: Usage): void {
  const data = components.get('block_entity_data');
  if (!isObject(data) || typeof data.id !== 'string' || data.id.includes('$(')) return;
  if (isKnownId('block_entity_type', data.id, '1.21.8')) return;
  const problem = `"${data.id}" is not a type of block entity, so the game ignored this \`block_entity_data\`. Now it rejects the whole item.`;
  if (usage.isPattern) {
    usage.report.unsupported(`${problem} Use the correct type.`);
    return;
  }
  components.delete('block_entity_data');
  usage.report.repaired(
    `${problem} The component was removed. If the data should have an effect, add it with the correct type, for example \`minecraft:shulker_box\` for all colors.`,
  );
}
