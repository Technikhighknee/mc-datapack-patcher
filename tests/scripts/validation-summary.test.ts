import { describe, expect, it } from 'vitest';
import { summarizeValidation } from '../../scripts/lib/validation-summary.ts';

const accepted = { datapacks: ['a'], hasStarted: true, problems: [] };

describe('summarizeValidation', () => {
  it('passes if both versions accept a case', () => {
    const { isSuccessful, markdown } = summarizeValidation(
      [{ name: 'a', from: '1', to: '2' }],
      [
        { version: '1', ...accepted },
        { version: '2', ...accepted },
      ],
    );
    expect(isSuccessful).toBe(true);
    expect(markdown).toContain('| Passed | 1 |');
  });

  it('fails if a version was not tested or has problems', () => {
    const cases = [{ name: 'a', from: '1', to: '2' }];
    expect(summarizeValidation(cases, [{ version: '1', ...accepted }]).isSuccessful).toBe(false);
    const { isSuccessful, markdown } = summarizeValidation(cases, [
      { version: '1', ...accepted },
      { version: '2', datapacks: ['a'], hasStarted: false, problems: ['Broken recipe'] },
    ]);
    expect(isSuccessful).toBe(false);
    expect(markdown).toContain('The server did not start.');
    expect(markdown).toContain('Broken recipe');
  });

  it('lists skipped cases and only tolerates expected ones', () => {
    const skip = (isExpected: boolean) =>
      summarizeValidation(
        [{ name: 'a', from: '1', to: '2', skipped: { reason: 'No equivalent.', isExpected } }],
        [],
      );
    expect(skip(true).isSuccessful).toBe(true);
    expect(skip(true).markdown).toContain('- `a`: No equivalent.');
    expect(skip(false).isSuccessful).toBe(false);
  });

  it('does not accept an empty selection', () => {
    expect(summarizeValidation([], []).isSuccessful).toBe(false);
  });
});
