import { type DataObject, type DataValue, isObject, isSameId, Literal } from '#patch-api';

/** Block and fluid states in predicates must now be strings: `7` becomes `"7"`. */
export function convertStateMatchers(object: DataObject): void {
  if (isObject(object.state)) convertProperties(object.state);
  const isStateCondition = isSameId(object.condition, 'block_state_property');
  if (isStateCondition && isObject(object.properties)) convertProperties(object.properties);
}

function convertProperties(properties: DataObject): void {
  for (const [name, value] of Object.entries(properties)) {
    if (isObject(value)) convertProperties(value);
    else if (value !== undefined) properties[name] = toText(value);
  }
}

function toText(value: DataValue): DataValue {
  if (value instanceof Literal) return value.text;
  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : value;
}
