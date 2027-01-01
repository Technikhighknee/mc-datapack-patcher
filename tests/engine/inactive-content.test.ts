import { expect, test } from 'vitest';
import { loadPatches } from '../../scripts/lib/load-patches.ts';
import { migrateDatapack } from '../../src/engine/index.ts';

const patches = await loadPatches();
const encode = (value: unknown) =>
  new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value));
const decode = (bytes?: Uint8Array) => bytes && new TextDecoder().decode(bytes);

const metadata = (format: number, overlays?: object[]) =>
  encode({
    pack: { pack_format: format, description: '' },
    ...(overlays && { overlays: { entries: overlays } }),
  });

test('disables files that only newer versions read', () => {
  const { report, files } = migrateDatapack({
    files: new Map([
      ['pack.mcmeta', metadata(10)],
      ['data/a/damage_type/new.json', encode({ message_id: 'a', exhaustion: 0, scaling: 'never' })],
      ['data/a/mod_data/other.json', encode({ kept: true })],
    ]),
    from: '1.19',
    to: '1.19.4',
    patches,
  });
  expect([...files!.keys()]).toEqual([
    'data/a/damage_type/new.json.disabled',
    'data/a/mod_data/other.json',
    'pack.mcmeta',
  ]);
  expect(report.outcome).toBe('needs-review');
  expect(report.changes).toContainEqual(
    expect.objectContaining({ kind: 'moved', previousPath: 'data/a/damage_type/new.json' }),
  );
});

test('does not activate overlays that were made for other versions', () => {
  const overlay = (directory: string, min: number, max: number) => ({
    directory,
    formats: [min, max],
  });
  const { report, files } = migrateDatapack({
    files: new Map([
      ['pack.mcmeta', metadata(41, [overlay('old', 30, 41), overlay('new', 48, 60)])],
      ['old/data/a/functions/x.mcfunction', encode('say old')],
      ['new/data/a/function/x.mcfunction', encode('say new')],
    ]),
    from: '1.20.6',
    to: '1.21',
    patches,
  });
  const { overlays } = JSON.parse(decode(files!.get('pack.mcmeta'))!);
  expect(overlays.entries.map((entry: { directory: string }) => entry.directory)).toEqual(['old']);
  expect(decode(files!.get('old/data/a/function/x.mcfunction'))).toBe('say old');
  expect(decode(files!.get('new/data/a/function/x.mcfunction'))).toBe('say new');
  expect(report.steps[0]!.diagnostics[0]!.message).toContain('overlay "new"');
});
