import { type DataValue, isObject, orderProperties, type Usage } from '#patch-api';

/** The order in which the game writes the style of a name. The content comes first. */
const OLD_ORDER =
  'hoverEvent insertion font obfuscated clickEvent italic underlined strikethrough color bold'.split(
    ' ',
  );
const NEW_ORDER =
  'hoverEvent insertion font strikethrough obfuscated clickEvent bold italic underlined color'.split(
    ' ',
  );

/** The game compares the names of entities as text, so the order of their properties matters. */
export function convertComparedName(name: DataValue, { isPattern }: Usage): DataValue {
  if (!isPattern || typeof name !== 'string' || !/^\s*\{/.test(name)) return name;
  try {
    const component = JSON.parse(name) as DataValue;
    const text = JSON.stringify(component);
    // A name in another order never matched, and it must not start to.
    if (JSON.stringify(orderStyle(component, OLD_ORDER)) !== text) return name;
    const ordered = JSON.stringify(orderStyle(component, NEW_ORDER));
    return ordered === text ? name : ordered;
  } catch {
    return name;
  }
}

function orderStyle(value: DataValue, order: string[]): DataValue {
  if (Array.isArray(value)) return value.map((item) => orderStyle(item, order));
  if (!isObject(value)) return value;
  const content = Object.keys(value).filter((key) => !order.includes(key));
  const ordered = orderProperties(value, [...content, ...order]);
  for (const [key, child] of Object.entries(ordered)) {
    if (child !== undefined) ordered[key] = orderStyle(child, order);
  }
  return ordered;
}
