import { expect, test } from 'vitest';
import data from '../generated/registries.json' with { type: 'json' };
import { legacyDirectories } from '../scripts/lib/legacy-directories.ts';
import { registriesOf } from '../src/minecraft/official-registries.ts';
import { currentDirectoryName } from '../src/minecraft/registries.ts';

test('knows which entries and directories exist in a version', () => {
  const old = registriesOf('1.20.6')!;
  const current = registriesOf('1.21')!;
  expect([old.readsDirectory('recipes'), old.readsDirectory('recipe')]).toEqual([true, false]);
  expect([current.readsDirectory('recipes'), current.readsDirectory('recipe')]).toEqual([
    false,
    true,
  ]);
  expect(old.has('item', 'minecraft:stick')).toBe(true);
  expect(old.has('item', 'minecraft:mace_of_doom')).toBe(false);
  expect(old.has('tags/items', 'logs')).toBe(true);
  expect(registriesOf('1.16.5')!.has('worldgen/biome', 'plains')).toBeUndefined();
  expect(registriesOf('1.12')).toBeUndefined();
});

test('the hand-written directories agree with the first official list', () => {
  const official = registriesOf('1.21.2')!;
  const own = legacyDirectories('1.21.1', []).filter((name) => !name.startsWith('tags/'));
  expect(own.filter((name) => !official.readsDirectory(name))).toEqual([]);
});

test('every vanilla file is in a directory that the version reads', () => {
  const missing = data.versions.flatMap((version) => {
    const registries = registriesOf(version)!;
    return Object.keys(data.files)
      .filter((name) => registries.has(name, 'x') !== undefined)
      .filter((name) => !registries.isExtensible(name) && !(name in data.entries))
      .map((name) => `${version} ${currentDirectoryName(name)}`);
  });
  expect(missing).toEqual([]);
});
