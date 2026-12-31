import {
  type Command,
  type DataObject,
  isObject,
  isSameId,
  mapEmbeddedData,
  parseStructuredArgument,
  renameKey,
  visitObjects,
} from '#patch-api';

const FURNACES = ['furnace', 'blast_furnace', 'smoker'];

const FURNACE_FIELDS: Record<string, string> = {
  CookTime: 'cooking_time_spent',
  CookTimeTotal: 'cooking_total_time',
  BurnTime: 'lit_time_remaining',
};

/** Renames furnace fields in `/setblock` and `/fill` block arguments. */
export function convertBlockCommand(command: Command): void {
  command.args = command.args.map((argument) => {
    const { head } = parseStructuredArgument(argument);
    if (!FURNACES.some((furnace) => isSameId(head, furnace))) return argument;
    return mapEmbeddedData(argument, (data) => {
      if (isObject(data)) renameFields(data, FURNACE_FIELDS);
      return data;
    });
  });
}

/** Renames the fuse of summoned TNT minecarts, including passengers. */
export function convertSummonCommand(command: Command): void {
  const [entity] = command.args;
  command.args = command.args.map((argument) =>
    mapEmbeddedData(argument, (data) => {
      if (isObject(data) && isSameId(entity, 'tnt_minecart'))
        renameFields(data, { TNTFuse: 'fuse' });
      return visitObjects(data, (passenger) => {
        if (isSameId(passenger.id, 'tnt_minecart')) renameFields(passenger, { TNTFuse: 'fuse' });
      });
    }),
  );
}

function renameFields(object: DataObject, names: Record<string, string>): void {
  for (const [from, to] of Object.entries(names)) renameKey(object, from, to);
}
