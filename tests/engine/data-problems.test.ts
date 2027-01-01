import { expect, test } from 'vitest';
import { loadPatches } from '../../scripts/lib/load-patches.ts';
import { migrateDatapack } from '../../src/engine/index.ts';
import { schemaOf } from '../../src/minecraft/schema/official-schema.ts';

const patches = await loadPatches();
const encode = (value: unknown) =>
  new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value));

/** The severities and messages for a datapack that is migrated from 1.21.4 to 1.21.5. */
function diagnose(files: Record<string, unknown>, overlays?: object[]) {
  const metadata = {
    pack: { pack_format: 61, description: '' },
    ...(overlays && { overlays: { entries: overlays } }),
  };
  const { report } = migrateDatapack({
    files: new Map(
      Object.entries({ 'pack.mcmeta': metadata, ...files }).map(([path, value]) => [
        path,
        encode(value),
      ]),
    ),
    from: '1.21.4',
    to: '1.21.5',
    patches,
  });
  return report.steps[0]!.diagnostics.map(({ severity, message }) => `${severity}: ${message}`);
}

const predicate = (name: string) => ({ condition: 'minecraft:reference', name });
const table = (item: string) => ({
  pools: [{ rolls: 1, entries: [{ type: 'minecraft:item', name: item }] }],
});

test('mistakes of the original datapack are warnings', () => {
  const [message, ...others] = diagnose({ 'data/a/loot_table/x.json': table('minecraft:stik') });
  expect(message).toMatch(/^warning: Minecraft 1\.21\.4 probably already has problems/);
  expect(message).toContain('the item `minecraft:stik` does not exist');
  expect(others).toEqual([]);
});

test('content of mods and other datapacks cannot be verified', () => {
  const messages = diagnose({
    'data/a/predicate/own.json': predicate('a:missing'),
    'data/a/predicate/other.json': predicate('some_mod:night'),
  });
  expect(messages.filter((message) => message.includes('a:missing'))).toEqual([
    expect.stringContaining('probably already has problems'),
  ]);
  expect(messages.filter((message) => message.includes('some_mod:night'))).toEqual([
    expect.stringContaining('needs a mod or another datapack'),
  ]);
});

test('valid references to own files are not reported', () => {
  expect(
    diagnose({
      'data/a/predicate/x.json': predicate('a:y'),
      'data/a/predicate/y.json': { condition: 'minecraft:random_chance', chance: 0.5 },
    }),
  ).toEqual([]);
});

test('only the file that replaces the others is checked', () => {
  const files = {
    'data/a/loot_table/x.json': table('minecraft:stik'),
    'fixed/data/a/loot_table/x.json': table('minecraft:stick'),
  };
  expect(diagnose(files, [{ directory: 'fixed', formats: 61 }])).toEqual([]);
});

test('the schema accepts what old versions tolerated', () => {
  const advancement = {
    display: { title: 'A', description: 'B', icon: { item: 'stick' }, hidden: 'true' },
    criteria: { a: { trigger: 'minecraft:impossible' } },
  };
  const problemsIn = (version: string) => {
    const schema = schemaOf(version);
    return schema
      .check(advancement, schema.entry('minecraft:resource', 'advancement'))
      .problems.map(({ path }) => path.join('.'));
  };
  expect(problemsIn('1.20.1')).toEqual([]);
  expect(problemsIn('1.20.4')).toEqual(['display.hidden']);
});

test('the schema names the types that a version uses', () => {
  const [older, newer] = ['1.19.3', '1.19.4'].map((version) => schemaOf(version).typeNames());
  expect(older!.has('ItemStack')).toBe(true);
  expect(older!.has('Interaction')).toBe(false);
  expect(newer!.has('Interaction')).toBe(true);
});

test('a type that ignores everything is not preferred to one that tolerates a value', () => {
  // The game also read the location from the conditions themselves.
  const criterion = {
    trigger: 'minecraft:location',
    conditions: { player: { player: { advancements: { 'a:b': 'true' } } } },
  };
  const schema = schemaOf('1.18.2');
  const { typed } = schema.check(
    { criteria: { x: criterion } },
    schema.placeOfFile('advancement').type,
  );
  const conditions = typed.children.get('criteria')!.children.get('x')!.children.get('conditions')!;
  const player = conditions.children.get('player')!;
  expect(player.types).toContain('OldEntityPredicate');
  expect(player.children.get('player')!.types).toContain('PlayerPredicate');
});
