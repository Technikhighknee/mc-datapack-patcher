import { zipSync } from 'fflate';
import { describe, expect, test } from 'vitest';
import { DatapackError, readArchive, writeArchive } from '../../src/engine/index.ts';
import { createPack, textOf } from '../helpers.ts';

const limits = { archiveBytes: 10_000, extractedBytes: 10_000, files: 5 };
const bytes = (text: string) => new TextEncoder().encode(text);

/** Finds the first signature so tests can damage a specific part of the archive. */
function indexOfSignature(archive: Uint8Array, signature: number[]): number {
  return archive.findIndex((_, index) => signature.every((byte, i) => archive[index + i] === byte));
}

const CENTRAL_ENTRY = [0x50, 0x4b, 1, 2];

describe('reading archives', () => {
  test('restores what was written, including binary and Unicode content', () => {
    const files = createPack({ 'data/a/function/ü.mcfunction': 'say hi' });
    files.set('data/a/structure/b.nbt', new Uint8Array([0, 255, 10, 13]));
    expect(new Map([...readArchive(writeArchive(files))].sort())).toEqual(
      new Map([...files].sort()),
    );
  });

  test('ignores directory entries', () => {
    expect([...readArchive(zipSync({ 'data/': new Uint8Array(), a: bytes('a') })).keys()]).toEqual([
      'a',
    ]);
  });

  test.each(['../evil', 'a/../../evil', '/absolute', 'C:/evil', 'a\\b', 'a//b', './a'])(
    'rejects the unsafe path %s',
    (path) => {
      expect(() => readArchive(zipSync({ [path]: bytes('x') }))).toThrow(/unsafe file path/);
    },
  );

  test.each([
    ['nothing', new Uint8Array()],
    ['text', bytes('this is not a zip archive at all, but it is long enough')],
    ['a truncated archive', zipSync({ a: bytes('content') }).slice(0, -30)],
  ])('rejects %s', (_, content) => {
    expect(() => readArchive(content)).toThrow(DatapackError);
  });

  test('detects damaged content through the checksum', () => {
    const archive = zipSync({ a: [bytes('content'), { level: 0 }] });
    archive[31 + 2] = 0;
    expect(() => readArchive(archive)).toThrow(/damaged/);
  });

  test('rejects duplicate and encrypted entries', () => {
    const duplicate = zipSync({ aa: bytes('1'), ab: bytes('2') });
    const second = duplicate.lastIndexOf('b'.charCodeAt(0));
    duplicate[second] = 'a'.charCodeAt(0);
    expect(() => readArchive(duplicate)).toThrow(/more than once/);

    const encrypted = zipSync({ a: bytes('1') });
    encrypted[indexOfSignature(encrypted, CENTRAL_ENTRY) + 8]! |= 1;
    expect(() => readArchive(encrypted)).toThrow(/Password-protected/);
  });

  test('enforces limits before extracting', () => {
    const large = zipSync({ a: new Uint8Array(20_000) });
    expect(large.length).toBeLessThan(limits.archiveBytes);
    expect(() => readArchive(large, limits)).toThrow(/extract to more than/);
    expect(() => readArchive(new Uint8Array(10_001), limits)).toThrow(/larger than/);
    const many = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`f${i}`, bytes('x')]));
    expect(() => readArchive(zipSync(many), limits)).toThrow(/more than 5 files/);
  });

  test('stops archives that lie about their extracted size', () => {
    const archive = zipSync({ a: new Uint8Array(20_000) });
    const entry = indexOfSignature(archive, CENTRAL_ENTRY);
    new DataView(archive.buffer).setUint32(entry + 24, 10, true);
    expect(() => readArchive(archive, limits)).toThrow(/damaged/);
  });
});

test('writing is reproducible and independent of the file order', () => {
  const files = createPack({ b: 'b', a: 'a' });
  const reversed = new Map([...files].reverse());
  expect(writeArchive(files)).toEqual(writeArchive(reversed));
  expect(textOf(readArchive(writeArchive(files)), 'a')).toBe('a');
});
