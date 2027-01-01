import { describe, expect, test } from 'vitest';
import { commandSyntax, parseCommandLine, renderCommandLine } from '../../src/formats/command.ts';
import { asIntegerList, asNumber, Literal } from '../../src/formats/data.ts';
import { mapFunctionCommands } from '../../src/formats/function-file.ts';
import { detectIndent, parseJson, stringifyJson } from '../../src/formats/json.ts';
import { parseSnbt, stringifySnbt } from '../../src/formats/snbt.ts';
import { splitArguments } from '../../src/formats/text-splitting.ts';

describe('JSON', () => {
  test('keeps 64-bit integers exact', () => {
    const text = '{"seed":-9223372036854775807}';
    expect(stringifyJson(parseJson(text).value, '')).toBe(text);
  });

  test('tolerates comments and a byte order mark like the game does', () => {
    const { value, hasComments } = parseJson('\uFEFF{ // note\n "a": /* b */ 1 }');
    expect(value).toEqual({ a: 1 });
    expect(hasComments).toBe(true);
  });

  test('decodes escapes', () => {
    expect(parseJson(String.raw`"\u00e9\n\"\\"`).value).toBe('é\n"\\');
  });

  test('keeps a __proto__ key as data', () => {
    expect(stringifyJson(parseJson('{"__proto__":{"a":1}}').value, '')).toBe(
      '{"__proto__":{"a":1}}',
    );
  });

  test.each(['', '{', '{"a":}', '[1,]', '{"a":1,}', '01', '{} x', '"a', "{'a':1}"])(
    'rejects %j',
    (text) => {
      expect(() => parseJson(text)).toThrow(/line \d+, column \d+/);
    },
  );

  test('detects the indentation', () => {
    expect(detectIndent('{\n\t"a": 1\n}')).toBe('\t');
    expect(detectIndent('{\n    "a": 1\n}')).toBe('    ');
    expect(detectIndent('{"a": 1}')).toBe('  ');
  });
});

describe('SNBT', () => {
  test.each([
    '{a:1b,b:2.5f,c:"x",d:[1,2],e:[I;1,2],f:{g:true}}',
    '{"with space":1}',
    '{text:\'{"text":"hi"}\'}',
    '{value:$(macro),list:[$(a)b]}',
    '[]',
  ])('round-trips %s', (text) => {
    expect(stringifySnbt(parseSnbt(text))).toBe(text);
  });

  test('keeps typed numbers and treats unquoted words as strings', () => {
    expect(parseSnbt('{a: 1.0 , b: stone}')).toEqual({ a: new Literal('1.0'), b: 'stone' });
  });

  test.each(['{', '{a}', '{a:}', '[1 2]', '{a:1}}', '"a'])('rejects %j', (text) => {
    expect(() => parseSnbt(text)).toThrow();
  });

  test('reads numbers and integer lists in every notation', () => {
    expect(asNumber(new Literal('5.5f'))).toBe(5.5);
    expect(asNumber(new Literal('$(x)'))).toBeUndefined();
    expect(asIntegerList(parseSnbt('[I;1,-2]'))).toEqual([1, -2]);
    expect(asIntegerList(parseSnbt('[1b,2]'))).toEqual([1, 2]);
    expect(asIntegerList(parseSnbt('[a]'))).toBeUndefined();
  });
});

describe('commands', () => {
  test('splits arguments outside of quotes and brackets', () => {
    expect(splitArguments('give @s stick[a={b: "c d"}] 1')).toEqual([
      'give',
      '@s',
      'stick[a={b: "c d"}]',
      '1',
    ]);
    expect(splitArguments('a "b \\" c" d')).toEqual(['a', '"b \\" c"', 'd']);
  });

  test('finds nested commands', () => {
    const line = parseCommandLine('  $execute as @a run return run give @s $(item)', []);
    expect(line.prefix).toBe('  $');
    expect(line.commands.map((command) => command.name)).toEqual(['execute', 'return', 'give']);
  });

  test.each([
    'execute as @a[name="run"] run say it\'s run [',
    'tellraw @a {"text":"a  b"}',
    'msg @a[name="a b"] hello  world',
    'say  double  spaces ',
    'execute if entity @s run',
    '$(command) x',
    '{ unbalanced',
  ])('renders %j unchanged', (text) => {
    expect(renderCommandLine(parseCommandLine(text, []))).toBe(text);
  });

  test('excludes chat messages from the syntax', () => {
    expect(commandSyntax('execute as @a run say minecraft:food', [])).toBe('execute as @a run say');
    expect(commandSyntax('msg @a[name="a b"] secret', [])).toBe('msg @a[name="a b"]');
  });
});

describe('function files', () => {
  const uppercase = (source: string, joinsLines = true) =>
    mapFunctionCommands(source, ({ text }) => text.toUpperCase(), { joinsLines });

  test('skips comments and blank lines and keeps line endings', () => {
    expect(uppercase('# a\r\n\r\nsay a\r\n')).toBe('# a\r\n\r\nSAY A\r\n');
  });

  test('joins continued lines only if the command changes', () => {
    const source = 'say a \\\n   b\nsay c';
    expect(mapFunctionCommands(source, ({ text }) => text, { joinsLines: true })).toBe(source);
    expect(uppercase(source)).toBe('SAY A B\nSAY C');
  });

  test('does not join lines before the game supported it', () => {
    expect(uppercase('# art \\\nsay a', false)).toBe('# art \\\nSAY A');
  });

  test('reports the line where a command starts', () => {
    const lines: number[] = [];
    const source = '# a\nsay \\\n b\nsay c';
    const collect = ({ text, line }: { text: string; line: number }) => {
      lines.push(line);
      return text;
    };
    mapFunctionCommands(source, collect, { joinsLines: true });
    expect(lines).toEqual([2, 4]);
  });
});
