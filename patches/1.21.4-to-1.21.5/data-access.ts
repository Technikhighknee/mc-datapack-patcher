import { type Command, mapEmbeddedData, withoutDefaultNamespace } from '#patch-api';

type DataKind = 'entity' | 'block' | 'storage';

/** A place where a command reads or writes data, e.g. `entity @s Inventory[0]`. */
export interface DataAccess {
  kind: DataKind;
  /** The selector, the first coordinate or the storage. */
  target: string;
  /** Index of the data path. For `/data merge`, it is the index of the merged data. */
  pathIndex: number;
  isMerge: boolean;
  /** Whether the data is read as text, as in `/data modify ... set string entity @s id`. */
  isText: boolean;
  /** Index of the value written by `/data modify ... value <value>`. */
  valueIndex?: number;
}

const TARGET_LENGTH: Record<DataKind, number> = { entity: 1, block: 3, storage: 1 };

export function findDataAccesses(command: Command): DataAccess[] {
  const { args } = command;
  const name = withoutDefaultNamespace(command.name);
  if (name !== 'data' && name !== 'execute' && name !== 'function') return [];
  return args.flatMap((argument, index): DataAccess[] => {
    if (argument !== 'entity' && argument !== 'block' && argument !== 'storage') return [];
    const before = args[index - 1];
    const isAccess =
      name !== 'execute'
        ? (name === 'data' && index === 1) || /^(?:from|string|with)$/.test(before ?? '')
        : before === 'data' ||
          (args[index - 2] === 'store' && /^(?:result|success)$/.test(before!));
    const pathIndex = index + 1 + TARGET_LENGTH[argument];
    if (!isAccess || args[pathIndex] === undefined) return [];
    const access: DataAccess = {
      kind: argument,
      target: args[index + 1]!,
      pathIndex,
      isMerge: name === 'data' && args[0] === 'merge',
      isText: before === 'string',
    };
    if (name === 'data' && args[0] === 'modify' && index === 1) {
      const valueKeyword = args.indexOf('value', pathIndex + 1);
      if (valueKeyword > 0) access.valueIndex = valueKeyword + 1;
    }
    return [access];
  });
}

/** Transforms the `{...}` filters of a data path such as `Items[{Slot:0b}].components`. */
export function mapPathFilters(path: string, transform: (filter: string) => string): string {
  let result = '';
  let rest = path;
  while (rest !== '') {
    const [plain] = /^(?:[^"'{]|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')*/.exec(rest)!;
    const filter = leadingCompound(rest.slice(plain.length));
    if (filter === '') return result + rest;
    result += plain + transform(filter);
    rest = rest.slice(plain.length + filter.length);
  }
  return result;
}

/** Returns the balanced `{...}` at the start of the text, or an empty string. */
export function leadingCompound(text: string): string {
  if (!text.startsWith('{')) return '';
  for (let end = text.indexOf('}'); end >= 0; end = text.indexOf('}', end + 1)) {
    const candidate = text.slice(0, end + 1);
    if (isCompound(candidate)) return candidate;
  }
  return '';
}

function isCompound(text: string): boolean {
  let isParsed = false;
  mapEmbeddedData(text, (value) => {
    isParsed = true;
    return value;
  });
  return isParsed;
}
