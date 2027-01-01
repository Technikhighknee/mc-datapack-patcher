/** Shorter words often differ in one letter although both are correct, such as `bed` and `red`. */
const SHORTEST_WORD = 5;
const SHORTEST_WORD_WITH_REPLACED_LETTER = 7;

/** Whether two names only differ in one missing, additional, wrong or swapped letter. */
export function isTypingError(written: string, intended: string): boolean {
  const left = written.split(/[/._-]/);
  const right = intended.split(/[/._-]/);
  if (left.length !== right.length || written === intended) return false;
  const different = left.flatMap((word, index) => (word === right[index] ? [] : [index]));
  if (different.length !== 1) return false;
  return isSimilarWord(left[different[0]!]!, right[different[0]!]!);
}

function isSimilarWord(left: string, right: string): boolean {
  const start = commonPrefix(left, right);
  const end = Math.min(
    commonPrefix([...left].reverse().join(''), [...right].reverse().join('')),
    Math.min(left.length, right.length) - start,
  );
  const changed = [left.slice(start, left.length - end), right.slice(start, right.length - end)];
  const [before, after] = changed as [string, string];
  // Numbers are deliberate, as in `level_1` and `level_2`.
  if (!/^[a-z]*$/.test(before + after)) return false;
  const length = Math.min(left.length, right.length);
  const isSwap = before.length === 2 && before === [...after].reverse().join('');
  if (isSwap || before.length + after.length === 1) return length >= SHORTEST_WORD;
  // Shortened names differ at the end, such as `enderma(n)` and `endermi(te)`.
  return (
    end > 0 &&
    before.length === 1 &&
    after.length === 1 &&
    length >= SHORTEST_WORD_WITH_REPLACED_LETTER
  );
}

function commonPrefix(left: string, right: string): number {
  let length = 0;
  while (length < left.length && left[length] === right[length]) length++;
  return length;
}
