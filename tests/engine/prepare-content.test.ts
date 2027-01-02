import { expect, test } from 'vitest';
import { loadPatches } from '../../scripts/lib/load-patches.ts';
import { migrateDatapack } from '../../src/engine/index.ts';

const patches = await loadPatches();
const FORMATS: Record<string, number> = { '1.18.2': 9, '1.20.1': 15, '1.20.2': 18, '1.21.1': 48 };

/** Migrates one file and returns its new text and the messages about it. */
function migrate(from: string, to: string, path: string, content: string | Uint8Array) {
  const encoder = new TextEncoder();
  const metadata = { pack: { pack_format: FORMATS[from], description: '' } };
  const { files, report } = migrateDatapack({
    files: new Map([
      ['pack.mcmeta', encoder.encode(JSON.stringify(metadata))],
      [path, typeof content === 'string' ? encoder.encode(content) : content],
    ]),
    from,
    to,
    patches,
  });
  const diagnostics = report.steps.flatMap((step) => step.diagnostics);
  return {
    text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(files!.get(path)),
    messages: diagnostics.map(({ severity, message }) => `${severity}: ${message}`),
  };
}

const FUNCTION = 'data/a/functions/x.mcfunction';
const PREDICATE = 'data/a/predicates/x.json';
const TAG = 'data/a/tags/items/x.json';

test('disables incomplete commands that would prevent a function from loading', () => {
  const source = 'say a\nscoreboard players set x y\nexecute as @a run\nsay b';
  const { text, messages } = migrate('1.20.1', '1.20.3', FUNCTION, source);
  expect(text).toBe('say a\n# scoreboard players set x y\n# execute as @a run\nsay b');
  expect(messages).toEqual([
    expect.stringContaining('repaired: The command `scoreboard players set x y` is incomplete.'),
    expect.stringContaining('repaired: The command `execute as @a run` is incomplete.'),
  ]);
});

test('keeps incomplete commands that the target version still skips', () => {
  const { text, messages } = migrate('1.20.1', '1.20.2', FUNCTION, 'execute as @a run');
  expect(text).toBe('execute as @a run');
  expect(messages).toEqual([expect.stringContaining('skips this command')]);
});

test('accepts spaces before data, as the game does', () => {
  const source = 'summon pig ~ ~ ~  {NoAI:1b}\ntellraw @a  {"text":"a"}';
  const unchanged = { text: source, messages: [] };
  expect(migrate('1.20.1', '1.20.2', FUNCTION, source)).toEqual(unchanged);
});

test('removes the character after a text component that the game ignored', () => {
  const { text, messages } = migrate('1.20.2', '1.20.5', FUNCTION, 'tellraw @a {"text":"a"}}');
  expect(text).toBe('tellraw @a {"text":"a"}');
  expect(messages).toEqual([expect.stringContaining('info: The character `}`')]);
});

test('corrects functions that did not load because of their first character', () => {
  const marked = migrate('1.20.1', '1.20.2', FUNCTION, '\uFEFF# a comment\nsay a');
  expect(marked.text).toBe('# a comment\nsay a');
  expect(marked.messages).toEqual([expect.stringContaining('byte order mark')]);
  const slashed = migrate('1.20.1', '1.20.2', FUNCTION, 'say a\n/seed');
  expect(slashed.text).toBe('say a\nseed');
  expect(slashed.messages).toEqual([expect.stringContaining('start with a slash')]);
});

test('reads files in the encoding of old editors', () => {
  const content = Uint8Array.from('say §a', (character) => character.charCodeAt(0));
  const { text, messages } = migrate('1.20.1', '1.20.2', FUNCTION, content);
  expect(text).toBe('say §a');
  expect(messages).toEqual([expect.stringContaining('Windows-1252')]);
});

test('keeps what the game read from a JSON file with something after its end', () => {
  const source = '{"condition":"survives_explosion"} }';
  const { text, messages } = migrate(
    '1.21.1',
    '1.21.2',
    PREDICATE.replace('predicates', 'predicate'),
    source,
  );
  expect(JSON.parse(text)).toEqual({ condition: 'survives_explosion' });
  expect(messages).toEqual([expect.stringContaining('info: Minecraft 1.21.2 does not load')]);
  expect(migrate('1.20.1', '1.20.2', PREDICATE, source)).toEqual({ text: source, messages: [] });
});

test('knows that tags are read differently', () => {
  const source = "{values:['minecraft:stick']}";
  expect(migrate('1.20.1', '1.20.2', TAG, source)).toEqual({ text: source, messages: [] });
  const { text, messages } = migrate('1.18.2', '1.19', TAG, source);
  expect(JSON.parse(text)).toEqual({ values: ['minecraft:stick'] });
  expect(messages).toEqual([expect.stringContaining('repaired: Minecraft 1.18.2 does not load')]);
});

test('keeps comments in files of registries, which were always allowed', () => {
  const path = 'data/a/worldgen/configured_feature/x.json';
  const source = '{"type":"minecraft:no_op", /* nothing */ "config":{}}';
  expect(migrate('1.20.1', '1.20.2', path, source)).toEqual({ text: source, messages: [] });
});

test('corrects JSON files that no version loads', () => {
  const source = '{\n  "condition": "survives_explosion", // always\n}\n';
  const { text, messages } = migrate('1.20.1', '1.20.2', PREDICATE, source);
  expect(text).toBe('{\n  "condition": "survives_explosion"\n}\n');
  expect(messages).toEqual([
    expect.stringContaining('must not contain comments and a comma after the last entry'),
  ]);
});

test('does not judge commands that are only compared', () => {
  const source = 'execute if block ~ ~ ~ command_block{Command:"DELETE"} run say a';
  expect(migrate('1.20.1', '1.20.2', FUNCTION, source)).toEqual({ text: source, messages: [] });
});

test('adds missing commas between lines of JSON', () => {
  const source = '{\n  "condition": "minecraft:random_chance"\n  "chance": 0.5\n}\n';
  const { text, messages } = migrate('1.20.1', '1.20.2', PREDICATE, source);
  expect(JSON.parse(text)).toEqual({ condition: 'minecraft:random_chance', chance: 0.5 });
  expect(messages).toEqual([expect.stringContaining('repaired: Minecraft 1.20.1 does not load')]);
});

test('reports invalid JSON once, no matter how many versions follow', () => {
  const source = '{"condition": "minecraft:random_chance" "chance": 0.5}';
  const { text, messages } = migrate('1.20.1', '1.20.6', PREDICATE, source);
  expect(text).toBe(source);
  expect(messages).toEqual([expect.stringContaining('because its JSON is invalid')]);
});

test('limits numbers that are too high for a command', () => {
  const source = 'worldborder set 60000000 10\nsay 60000000';
  const { text, messages } = migrate('1.20.1', '1.20.2', FUNCTION, source);
  expect(text).toBe('worldborder set 59999968 10\nsay 60000000');
  expect(messages).toEqual([expect.stringContaining('60000000 is too high for this command')]);
});
