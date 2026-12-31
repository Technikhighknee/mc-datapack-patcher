/** One step of a data path: a key, or an index, list filter or compound filter in brackets. */
export type PathNode = { key: string } | { index: string } | { filter: string };

/** Splits a data path such as `Items[{Slot:0b}].tag{a:1}."b c"`. Undefined if it is invalid. */
export function parsePath(path: string): PathNode[] | undefined {
  const nodes: PathNode[] = [];
  let position = 0;
  while (position < path.length) {
    const character = path[position]!;
    if (character === '.') {
      position++;
      continue;
    }
    if (character === '[' || character === '{') {
      const end = findEnd(path, position);
      if (end === undefined) return undefined;
      const text = path.slice(position, end);
      nodes.push(character === '{' ? { filter: text } : { index: text.slice(1, -1).trim() });
      position = end;
    } else if (character === '"' || character === "'") {
      const end = findStringEnd(path, position);
      nodes.push({ key: path.slice(position + 1, end - 1).replace(/\\(.)/g, '$1') });
      position = end;
    } else {
      const [key] = /^[^.[{"']+/.exec(path.slice(position))!;
      nodes.push({ key });
      position += key.length;
    }
  }
  return nodes;
}

export function renderPath(nodes: PathNode[]): string {
  return nodes
    .map((node, position) => {
      if ('index' in node) return `[${node.index}]`;
      if ('filter' in node) return node.filter;
      return (position > 0 ? '.' : '') + renderKey(node.key);
    })
    .join('');
}

function renderKey(key: string): string {
  // The game reads unquoted keys up to these characters.
  return /^[^\s.[\]{}"':]+$/.test(key) ? key : JSON.stringify(key);
}

function findStringEnd(text: string, start: number): number {
  for (let position = start + 1; position < text.length; position++) {
    if (text[position] === '\\') position++;
    else if (text[position] === text[start]) return position + 1;
  }
  return text.length;
}

function findEnd(text: string, start: number): number | undefined {
  let depth = 0;
  for (let position = start; position < text.length; position++) {
    const character = text[position]!;
    if (character === '"' || character === "'") position = findStringEnd(text, position) - 1;
    else if ('{['.includes(character)) depth++;
    else if ('}]'.includes(character) && --depth === 0) return position + 1;
  }
  return undefined;
}
