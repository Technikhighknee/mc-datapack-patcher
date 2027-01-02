import { loadPatches } from '../../scripts/lib/load-patches.ts';
import { migrateDatapack } from '../../src/engine/index.ts';

const patches = await loadPatches();
const PACK_FORMATS: Record<string, number | [number, number]> = {
  '1.17.1': 7,
  '1.20.2': 18,
  '1.20.4': 26,
  '1.20.6': 41,
  '1.21.1': 48,
  '1.21.8': 81,
  '26.1.2': [101, 1],
  '26.2': [107, 1],
  '26.3': [121, 0],
};

/** Migrates a datapack with the given files and returns what tests usually look at. */
export function migrateFiles(from: string, to: string, files: Record<string, unknown>) {
  const format = PACK_FORMATS[from]!;
  const pack =
    typeof format === 'number'
      ? { pack_format: format, description: '' }
      : { min_format: format, max_format: format, description: '' };
  const result = migrateDatapack({
    files: new Map(
      Object.entries({ 'pack.mcmeta': { pack }, ...files }).map(([path, value]) => [
        path,
        new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value)),
      ]),
    ),
    from,
    to,
    patches,
  });
  const text = (path: string) => {
    const content = result.files?.get(path);
    return content && new TextDecoder().decode(content);
  };
  return {
    report: result.report,
    text,
    json: (path: string) => JSON.parse(text(path) ?? 'null'),
    messages: result.report.steps.flatMap((step) =>
      step.diagnostics.map(({ severity, message }) => `${severity}: ${message}`),
    ),
  };
}
