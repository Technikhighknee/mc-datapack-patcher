import { type ItemComponents, isKnownId, isObject, type Usage } from '#patch-api';

/** The game ignored these components if their type was unknown, and now rejects the whole item. */
export function removeUnknownTypes(components: ItemComponents, usage: Usage): void {
  removeUnknownType(components, usage, {
    component: 'block_entity_data',
    registry: 'block_entity_type',
    kind: 'block entity',
    example: 'for example `minecraft:shulker_box` for all colors',
  });
  removeUnknownType(components, usage, {
    component: 'entity_data',
    registry: 'entity_type',
    kind: 'entity',
    example: 'for example `minecraft:pig`',
  });
}

function removeUnknownType(
  components: ItemComponents,
  { isPattern, report }: Usage,
  {
    component,
    registry,
    kind,
    example,
  }: { component: string; registry: string; kind: string; example: string },
): void {
  const data = components.get(component);
  if (!isObject(data) || typeof data.id !== 'string' || data.id.includes('$(')) return;
  if (isKnownId(registry, data.id, '1.21.8')) return;
  const problem = `"${data.id}" is not a type of ${kind}, so the game ignored this \`${component}\`. Now it rejects the whole item.`;
  if (isPattern) {
    report.unsupported(`${problem} Use the correct type.`);
    return;
  }
  components.delete(component);
  report.repaired(
    `${problem} The component was removed. If the data should have an effect, add it with the correct type, ${example}.`,
  );
}
