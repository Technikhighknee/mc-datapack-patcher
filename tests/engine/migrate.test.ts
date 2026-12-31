import { describe, expect, test } from 'vitest';
import { migrateDatapack, PatchCollection, renderReport } from '../../src/engine/index.ts';
import { customOperation, renameDirectories, updateJson } from '../../src/patch-api/index.ts';
import { createPack, singlePatch, testPatch, textOf } from '../helpers.ts';

const append = (path: string, text: string) =>
  customOperation(`Append ${text}`, (context) =>
    context.writeText(path, context.readText(path) + text),
  );

describe('successful migrations', () => {
  const patches = PatchCollection.fromDirectories({
    'b-to-c': testPatch(2, 3, renameDirectories({ second: 'third' }), append('log', 'c')),
    'a-to-b': testPatch(1, 2, renameDirectories({ first: 'second' }), append('log', 'b')),
    'c-to-d': testPatch(3, 3),
  });
  const files = createPack({ log: '', 'data/x/first/a.json': '{"a":1}', other: 'same' });
  const progress: string[] = [];
  const { report, files: result } = migrateDatapack({
    files,
    from: 'a',
    to: 'd',
    patches,
    onProgress: ({ patch, completed, total }) => progress.push(`${patch} ${completed}/${total}`),
  });

  test('applies all patches in order', () => {
    expect(textOf(result, 'log')).toBe('bc');
    expect(report.outcome).toBe('completed');
    expect(report.steps.map((step) => step.status)).toEqual(['applied', 'applied', 'applied']);
    expect(progress).toEqual(['a-to-b 0/3', 'b-to-c 1/3', 'c-to-d 2/3']);
  });

  test('reports changes relative to the original pack', () => {
    expect(report.changes).toEqual([
      {
        kind: 'moved',
        path: 'data/x/third/a.json',
        previousPath: 'data/x/first/a.json',
        isModified: false,
      },
      { kind: 'modified', path: 'log' },
      { kind: 'modified', path: 'pack.mcmeta' },
    ]);
  });

  test('updates the pack format', () => {
    expect(JSON.parse(textOf(result, 'pack.mcmeta')).pack.pack_format).toBe(3);
  });

  test('does not touch the input', () => {
    expect(textOf(files, 'log')).toBe('');
    expect([...files.keys()]).toContain('data/x/first/a.json');
  });

  test('is deterministic', () => {
    const again = migrateDatapack({ files, from: 'a', to: 'd', patches });
    expect(again).toEqual({ report, files: result });
  });

  test('renders a report', () => {
    const text = renderReport(report);
    expect(text).toContain('**Migration completed**');
    expect(text).toContain('moved: `data/x/first/a.json` → `data/x/third/a.json`');
  });
});

describe('failures', () => {
  const failing = customOperation('Fail', () => {
    throw new Error('broken patch');
  });

  test('stop the migration and return no files', () => {
    const patches = PatchCollection.fromDirectories({
      'a-to-b': testPatch(1, 1, append('log', 'b')),
      'b-to-c': testPatch(1, 1, failing),
      'c-to-d': testPatch(1, 1),
    });
    const { report, files } = migrateDatapack({
      files: createPack({ log: '' }),
      from: 'a',
      to: 'd',
      patches,
    });
    expect(files).toBeUndefined();
    expect(report.outcome).toBe('failed');
    expect(report.changes).toEqual([]);
    expect(report.steps.map((step) => step.status)).toEqual(['applied', 'failed', 'not-run']);
    expect(report.steps[1]!.diagnostics[0]!.message).toContain('broken patch');
    expect(renderReport(report)).toContain('No upgraded datapack was produced.');
  });

  test('include conflicts between files', () => {
    const { report } = migrateDatapack({
      files: createPack({ 'data/x/old/a.json': '1', 'data/x/new/a.json': '2' }),
      from: 'a',
      to: 'b',
      patches: singlePatch(renameDirectories({ old: 'new' })),
    });
    expect(report.outcome).toBe('failed');
  });

  test('do not include moves onto identical files', () => {
    const { report, files } = migrateDatapack({
      files: createPack({ 'data/x/old/a.json': '1', 'data/x/new/a.json': '1' }),
      from: 'a',
      to: 'b',
      patches: singlePatch(renameDirectories({ old: 'new' })),
    });
    expect(report.outcome).toBe('completed');
    expect(files?.has('data/x/old/a.json')).toBe(false);
  });

  test('never skip a missing transition', () => {
    const patches = PatchCollection.fromDirectories({
      'a-to-b': testPatch(1, 1),
      'c-to-d': testPatch(1, 1),
    });
    expect(() => migrateDatapack({ files: createPack({}), from: 'a', to: 'd', patches })).toThrow(
      /no complete migration path/,
    );
  });
});

describe('incomplete and special input', () => {
  const setFlag = updateJson({
    title: 'Set a flag',
    in: 'thing',
    update: (json) => ({ ...(json as object), migrated: true }),
  });

  test('unsupported constructs require attention', () => {
    const { report } = migrateDatapack({
      files: createPack({ 'data/x/thing/a.json': '{ broken' }),
      from: 'a',
      to: 'b',
      patches: singlePatch(setFlag),
    });
    expect(report.outcome).toBe('needs-attention');
    expect(report.steps[0]!.diagnostics[0]).toMatchObject({
      severity: 'unsupported',
      file: 'data/x/thing/a.json',
    });
  });

  test('warns if the declared format contradicts the selected version', () => {
    const { report } = migrateDatapack({
      files: createPack({}, 9),
      from: 'a',
      to: 'b',
      patches: singlePatch(setFlag),
    });
    expect(report.steps[0]!.diagnostics[0]!.message).toMatch(
      /declares format 9, but a uses format 1/,
    );
  });

  test('migrates active overlays and leaves others alone', () => {
    const { report, files } = migrateDatapack({
      files: createPack({
        'pack.mcmeta': {
          pack: { pack_format: 1, description: '' },
          overlays: {
            entries: [
              { directory: 'active', formats: [1, 5] },
              { directory: 'inactive', formats: [7, 9] },
            ],
          },
        },
        'active/data/x/thing/a.json': '{}',
        'inactive/data/x/thing/a.json': '{}',
      }),
      from: 'a',
      to: 'b',
      patches: singlePatch(setFlag),
    });
    expect(textOf(files, 'active/data/x/thing/a.json')).toContain('migrated');
    expect(textOf(files, 'inactive/data/x/thing/a.json')).toBe('{}');
    expect(report.steps[0]!.diagnostics.map((diagnostic) => diagnostic.message)).toEqual([
      expect.stringContaining('The overlay "inactive" is not used by a'),
    ]);
  });

  test('keeps the formatting of files whose content does not change', () => {
    const text = '{"a" :1 ,\n      "b":[ ]}';
    const { files } = migrateDatapack({
      files: createPack({ 'data/x/thing/a.json': text }),
      from: 'a',
      to: 'b',
      patches: singlePatch(updateJson({ title: 'Nothing', in: 'thing', update: () => {} })),
    });
    expect(textOf(files, 'data/x/thing/a.json')).toBe(text);
  });
});
