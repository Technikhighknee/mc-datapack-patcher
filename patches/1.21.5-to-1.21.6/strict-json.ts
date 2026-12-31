import type { PatchContext } from '#patch-api';

/** Matches strings as well, so that text such as "https://example.com" is not taken for a comment. */
const STRING_OR_COMMENT = /"(?:[^"\\]|\\.)*"|\/\/[^\n\r]*|\/\*[\s\S]*?\*\//g;

/** Removes comments and keeps the formatting of everything else. */
export function removeJsonComments(context: PatchContext): void {
  for (const { path } of context.resources()) {
    if (!path.endsWith('.json')) continue;
    const text = context.readText(path);
    const strict = text.replace(STRING_OR_COMMENT, (match) => (match.startsWith('"') ? match : ''));
    if (strict === text) continue;
    context.writeText(path, strict);
    context.reportAt(path).info('Comments are no longer allowed in JSON files and were removed.');
  }
}
