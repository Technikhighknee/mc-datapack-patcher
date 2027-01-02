import { commandBody, splitLine } from '../../formats/command.ts';
import { mapFunctionCommands } from '../../formats/function-file.ts';
import type { CommandGrammar } from '../../formats/grammar/command-grammar.ts';
import { grammarOf } from '../../formats/grammar/command-grammars.ts';
import { detectIndent, type JsonDeviation, parseJson, stringifyJson } from '../../formats/json.ts';
import { DataSyntaxError } from '../../formats/text-scanner.ts';
import { registriesOf } from '../../minecraft/official-registries.ts';
import {
  ignoresCharacterAfterText,
  skipsIncompleteCommands,
  toleratesInJson,
} from '../../minecraft/tolerances.ts';
import type { Reporter } from '../../patch-api/patch-context.ts';
import type { DatapackFiles } from '../datapack-files.ts';
import type { DiagnosticLog } from './diagnostics.ts';
import { findDirectory } from './inactive-files.ts';

interface PreparationOptions {
  from: string;
  to: string;
  /** Where data is read from: the pack itself and its active overlays. */
  roots: readonly string[];
  joinsLines: boolean;
  diagnostics: DiagnosticLog;
}

const BYTE_ORDER_MARK = '\uFEFF';

const DEVIATIONS: Record<JsonDeviation, string> = {
  comments: 'comments',
  'unusual-quotes': 'missing or single quotes',
  'unusual-separators': '`=` or `;` as separators',
  'trailing-commas': 'a comma after the last entry',
  'missing-commas': 'entries without a comma between them',
  'line-breaks': 'line breaks inside of quotes',
  'escaped-apostrophes': "`\\\\'` instead of `'`",
  'trailing-content': 'something after the end of the data',
};

/**
 * Writes files without the mistakes that the source version forgives, so that patches and newer
 * versions read the same as it does. Also corrects mistakes that it does not forgive, if only one
 * correction is possible. Such files had no effect before, so these corrections are warnings.
 */
export function prepareContent(files: DatapackFiles, options: PreparationOptions): DatapackFiles {
  const { from, roots, diagnostics } = options;
  const registries = registriesOf(from);
  const result = new Map(files);
  for (const [path, content] of files) {
    const isFunction = path.endsWith('.mcfunction');
    if (!isFunction && !path.endsWith('.json')) continue;
    const directory = findDirectory(path, roots);
    // The game skips files with other characters in their names.
    if (!/(?:^|\/)data\/[a-z0-9_./-]+$/.test(path)) continue;
    if (directory === undefined || registries?.readsDirectory(directory) === false) continue;
    const report = diagnostics.reporterFor(path);
    const text = decode(content, report);
    const prepared = isFunction
      ? prepareFunction(text.value, path, options)
      : prepareJson(text.value, directory, report, options);
    if (text.isConverted || prepared !== text.value) {
      result.set(path, new TextEncoder().encode(prepared));
    }
  }
  return result;
}

/** The game replaces bytes that are not UTF-8. Old editors on Windows wrote Windows-1252. */
function decode(content: Uint8Array, report: Reporter): { value: string; isConverted: boolean } {
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    return { value: decoder.decode(content), isConverted: false };
  } catch {
    report.repaired(
      'This file was not saved as UTF-8, so the game could not read characters such as `§` and `ä`. It was converted from the encoding Windows-1252. Check these characters.',
    );
    return { value: new TextDecoder('windows-1252').decode(content), isConverted: true };
  }
}

function prepareJson(
  text: string,
  directory: string,
  report: Reporter,
  { from, to }: PreparationOptions,
): string {
  let document: ReturnType<typeof parseJson>;
  try {
    document = parseJson(text, { isTolerant: true });
  } catch (error) {
    if (!(error instanceof DataSyntaxError)) throw error;
    if (text.trim() === '') {
      report.warning(
        `This file is empty, so Minecraft ${from} ignores it, and so do newer versions. Delete it if you do not need it.`,
      );
      return text;
    }
    report.unsupported(
      `Minecraft ${from} does not load this file, because its JSON is invalid: ${error.message}. It was not migrated. Correct it in the original datapack and migrate it again, or delete it if you do not need it.`,
    );
    return text;
  }
  const deviations = [...document.deviations];
  const isLoadedBy = (version: string) =>
    deviations.every((deviation) => toleratesInJson(version, deviation, directory));
  const wasLoaded = isLoadedBy(from);
  if (wasLoaded && isLoadedBy(to)) return text;
  const mistakes = deviations.map((deviation) => DEVIATIONS[deviation]).join(' and ');
  if (wasLoaded) {
    report.info(
      `Minecraft ${to} does not load JSON files with ${mistakes}. The file was rewritten as standard JSON with the same content.`,
    );
  } else {
    report.repaired(
      `Minecraft ${from} does not load this file, because JSON must not contain ${mistakes}. This was corrected, so the file has an effect now. Delete it if that is not intended.`,
    );
  }
  const lineEnding = /\r?\n$/.exec(text)?.[0] ?? '';
  return stringifyJson(document.value, detectIndent(text)) + lineEnding;
}

function prepareFunction(text: string, path: string, options: PreparationOptions): string {
  const { from, to, joinsLines, diagnostics } = options;
  const grammar = grammarOf(from);
  let source = text;
  if (source.startsWith(BYTE_ORDER_MARK)) {
    source = source.slice(BYTE_ORDER_MARK.length);
    diagnostics
      .reporterFor(path)
      .repaired(
        `Minecraft ${from} does not load this function, because the file starts with an invisible byte order mark. It was removed, so the function works now. Delete the function if that is not intended.`,
      );
  }
  if (!grammar) return source;
  return mapFunctionCommands(
    source,
    ({ text: line, line: number }) =>
      prepareCommand(line, grammar, diagnostics.reporterFor(path, number), { from, to }),
    { joinsLines },
  );
}

function prepareCommand(
  original: string,
  grammar: CommandGrammar,
  report: Reporter,
  { from, to }: { from: string; to: string },
): string {
  let line = original;
  // The values of macros are only known when they run.
  if (line.trimStart().startsWith('$')) return line;
  const body = commandBody(line);
  const error = grammar.findError(body);
  if (line.trimStart().startsWith('/') && (!error || error.isIncomplete)) {
    line = line.replace('/', '');
    report.repaired(
      `Minecraft ${from} does not load functions whose commands start with a slash. It was removed, so the function works now. Delete the function if that is not intended.`,
    );
  }
  if (error?.isIncomplete && skipsIncompleteCommands(from) && !skipsIncompleteCommands(to)) {
    report.repaired(
      `The command \`${body}\` is incomplete. Minecraft ${from} skips it, but ${to} would not load the whole function, so it is a comment now.`,
    );
    return `# ${line.trimStart()}`;
  }
  const limited = error && !error.isIncomplete ? grammar.limitNumber(body) : undefined;
  if (limited) {
    report.repaired(
      `Minecraft ${from} does not load this function, because ${limited.number} is too high for this command. It was replaced with ${limited.limit}, the highest possible number, so the function works now. Delete the function if that is not intended.`,
    );
    const { prefix, suffix } = splitLine(line);
    return prefix + limited.text + suffix;
  }
  const isCorrected = ignoresCharacterAfterText(from) && !ignoresCharacterAfterText(to);
  return isCorrected ? removeCharacterAfterText(line, grammar, report) : line;
}

/** `tellraw @a {"text":"a"}}` worked, because the game ignored the last character. */
function removeCharacterAfterText(line: string, grammar: CommandGrammar, report: Reporter): string {
  const { prefix, body, suffix } = splitLine(line);
  const last = grammar.tryParse(body)?.at(-1)?.at(-1);
  if (last?.parser !== 'minecraft:component') return line;
  const text = body.slice(last.start, last.end);
  if (isJson(text) || !isJson(text.slice(0, -1))) return line;
  report.info(
    `The character \`${text.at(-1)}\` after the text component was removed, because newer versions no longer ignore it.`,
  );
  return prefix + body.slice(0, last.end - 1) + suffix;
}

function isJson(text: string): boolean {
  try {
    parseJson(text);
    return true;
  } catch {
    return false;
  }
}
