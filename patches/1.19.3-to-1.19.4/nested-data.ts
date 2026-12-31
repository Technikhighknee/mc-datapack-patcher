import {
  type Command,
  type DataObject,
  type DataValue,
  mapEmbeddedData,
  visitObjects,
} from '#patch-api';

/** Visits all objects in a value, including those in JSON or SNBT that is stored as a string. */
export function visitNestedObjects(
  value: DataValue,
  visit: (object: DataObject) => void,
): DataValue {
  const mapStrings = (current: DataValue): DataValue => {
    if (typeof current === 'string') {
      return mapEmbeddedData(current, (nested) => visitNestedObjects(nested, visit));
    }
    return Array.isArray(current) ? current.map(mapStrings) : current;
  };
  return visitObjects(mapStrings(value), (object) => {
    for (const [key, child] of Object.entries(object)) {
      if (child !== undefined) object[key] = mapStrings(child);
    }
    visit(object);
  });
}

/** Visits all objects in the arguments of a command. */
export function visitCommandObjects(command: Command, visit: (object: DataObject) => void): void {
  const end = command.freeTextStart;
  command.args = command.args.map((argument, index) =>
    index < end ? mapEmbeddedData(argument, (value) => visitNestedObjects(value, visit)) : argument,
  );
}
