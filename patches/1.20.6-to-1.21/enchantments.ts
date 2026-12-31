import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  mapEmbeddedData,
  parseStructuredArgument,
  renameKey,
  renderStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';

const PREDICATES = ['enchantments', 'stored_enchantments'];

/** Converts `{ "minecraft:enchantments": [{ "enchantment": "..." }] }`. */
export function convertEnchantmentPredicates(object: DataObject): void {
  for (const [key, value] of Object.entries(object)) {
    if (value !== undefined && PREDICATES.includes(withoutDefaultNamespace(key)))
      convertList(value);
  }
}

/** Converts item predicate arguments such as `*[enchantments~[{enchantment:"mending"}]]`. */
export function convertEnchantmentPredicateArguments(command: Command): void {
  command.args = command.args.map((argument, index) => {
    if (index >= command.freeTextStart || argument.startsWith('@')) return argument;
    const structured = parseStructuredArgument(argument);
    for (const entry of structured.brackets ?? []) {
      const isPredicate = PREDICATES.includes(withoutDefaultNamespace(entry.key.trim()));
      if (!isPredicate || entry.operator.trim() !== '~') continue;
      entry.value = mapEmbeddedData(entry.value, convertList);
    }
    return renderStructuredArgument(structured);
  });
}

function convertList(value: DataValue): DataValue {
  for (const predicate of Array.isArray(value) ? value : []) {
    if (isObject(predicate)) renameKey(predicate, 'enchantment', 'enchantments');
  }
  return value;
}
