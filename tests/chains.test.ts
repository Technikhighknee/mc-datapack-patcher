import { describe, expect, test } from 'vitest';
import { loadChains } from '../scripts/lib/chains.ts';
import { loadPatches } from '../scripts/lib/load-patches.ts';
import { migrateDatapack, readArchive, writeArchive } from '../src/engine/index.ts';
import { toReadable } from './readable-files.ts';

/** Upgrades the complete datapacks in `tests/chains` with the real patches. */
const patches = await loadPatches();

describe.each(loadChains())('$name: $from to $to', ({ input, expected, from, to }) => {
  const migrate = () => {
    const result = migrateDatapack({ files: readArchive(writeArchive(input)), from, to, patches });
    return { report: result.report, archive: result.files && writeArchive(result.files) };
  };

  test('produces the expected datapack', () => {
    const { report, archive } = migrate();
    const problems = report.steps
      .flatMap((step) => step.diagnostics)
      .filter((diagnostic) => diagnostic.severity !== 'info');
    expect(problems).toEqual([]);
    expect(report.outcome).toBe('completed');
    expect(toReadable(readArchive(archive!))).toEqual(toReadable(expected));
  });

  test('produces identical archives every time', () => {
    expect(migrate()).toEqual(migrate());
  });
});
