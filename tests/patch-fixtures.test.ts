import { describe, expect, test } from 'vitest';
import { loadFixtures } from '../scripts/lib/fixtures.ts';
import { loadPatches } from '../scripts/lib/load-patches.ts';
import { migrateDatapack } from '../src/engine/index.ts';
import { toReadable } from './readable-files.ts';

/** Discovers and runs `patches/<transition>/fixtures/<name>` for every patch. */
const patches = await loadPatches();
const selected = process.env.PATCH;

for (const patch of patches.patches) {
  if (selected && patch.id !== selected) continue;
  describe(patch.id, () => {
    const fixtures = loadFixtures(patch);

    test('has fixtures if it transforms datapacks', () => {
      if (patch.operations.length > 0) expect(fixtures).not.toHaveLength(0);
    });

    test.each(fixtures)('$name', ({ input, expected, diagnostics }) => {
      const before = toReadable(input);
      const { report, files } = migrateDatapack({
        files: input,
        from: patch.from,
        to: patch.to,
        patches,
      });

      expect(report.steps[0]!.diagnostics).toEqual(
        diagnostics.map((diagnostic) => ({
          ...diagnostic,
          message: expect.stringContaining(diagnostic.message),
        })),
      );
      expect(files && toReadable(files)).toEqual(expected && toReadable(expected));
      expect(toReadable(input), 'the input must stay unchanged').toEqual(before);
    });
  });
}
