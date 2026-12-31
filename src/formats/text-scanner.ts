export class DataSyntaxError extends Error {
  override name = 'DataSyntaxError';
}

/** A cursor over source text with the primitives shared by the JSON and SNBT parsers. */
export class TextScanner {
  readonly text: string;
  position = 0;

  constructor(text: string) {
    this.text = text;
  }

  get current(): string {
    return this.text[this.position] ?? '';
  }

  get isAtEnd(): boolean {
    return this.position >= this.text.length;
  }

  skipWhitespace(): void {
    while (/\s/.test(this.current)) this.position++;
  }

  /** Consumes the expected text if it is next. */
  tryConsume(expected: string): boolean {
    if (!this.text.startsWith(expected, this.position)) return false;
    this.position += expected.length;
    return true;
  }

  consume(expected: string): void {
    if (!this.tryConsume(expected)) this.fail(`expected "${expected}"`);
  }

  /** Consumes the text matched by a sticky (`y`) expression. */
  consumeMatch(pattern: RegExp): string {
    pattern.lastIndex = this.position;
    const match = pattern.exec(this.text)?.[0] ?? '';
    this.position += match.length;
    return match;
  }

  fail(problem: string): never {
    const before = this.text.slice(0, this.position).split('\n');
    const column = before.at(-1)!.length + 1;
    const found = this.isAtEnd ? 'end of text' : `"${this.current}"`;
    throw new DataSyntaxError(
      `${problem} at line ${before.length}, column ${column}, found ${found}`,
    );
  }
}
