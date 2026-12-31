import { parseJson } from '../src/formats/json.ts';

/** Converts files to values with useful diffs: JSON is compared by content, not formatting. */
export function toReadable(files: ReadonlyMap<string, Uint8Array>): Record<string, unknown> {
  return Object.fromEntries(
    [...files]
      .sort(([left], [right]) => (left < right ? -1 : 1))
      .map(([path, content]) => [path, read(path, content)]),
  );
}

function read(path: string, content: Uint8Array): unknown {
  const text = new TextDecoder().decode(content).replaceAll('\r\n', '\n');
  if (!/\.(?:json|mcmeta)$/.test(path)) return text;
  try {
    return parseJson(text).value;
  } catch {
    return text;
  }
}
