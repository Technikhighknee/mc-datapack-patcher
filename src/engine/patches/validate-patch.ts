import type { PackFormat, PatchDefinition } from '../../patch-api/patch-definition.ts';
import { isNewerFormat } from '../pack-metadata.ts';

/** Checks one patch definition. Messages tell contributors how to fix the problem. */
export function findPatchProblems(definition: unknown): string[] {
  if (typeof definition !== 'object' || definition === null) {
    return ['patch.ts must have a default export created with definePatch()'];
  }
  const patch = definition as Partial<PatchDefinition>;
  const problems: string[] = [];
  const require = (condition: boolean, problem: string) => {
    if (!condition) problems.push(problem);
  };

  require(isText(patch.summary), '`summary` must describe the transition');
  const { from, to } = patch.packFormat ?? {};
  if (isPackFormat(from) && isPackFormat(to)) {
    require(!isNewerFormat(from, to), '`packFormat` must not decrease');
  } else {
    problems.push('`packFormat.from` and `packFormat.to` must be a number or [major, minor]');
  }

  require(Array.isArray(patch.sources) &&
    patch.sources.length > 0, '`sources` must reference at least one authoritative source');
  for (const source of Array.isArray(patch.sources) ? patch.sources : []) {
    require(isText(source?.title) &&
      isHttpsUrl(source?.url), 'every source needs a `title` and an https `url`');
  }

  require(Array.isArray(patch.limitations) &&
    patch.limitations.every(isText), '`limitations` must be a list of texts');
  require(patch.compatibility === 'verified' ||
    patch.compatibility === 'partial', '`compatibility` must be "verified" or "partial"');
  require(patch.compatibility !== 'partial' ||
    (patch.limitations?.length ?? 0) >
      0, 'a patch with partial compatibility must list its `limitations`');
  require(Array.isArray(patch.operations) &&
    patch.operations.every(
      (operation) => isText(operation?.title) && typeof operation.apply === 'function',
    ), '`operations` must be created with the functions of the patch API');
  require(patch.operations?.length !== 0 ||
    isText(
      patch.evidence,
    ), 'a patch without operations must use defineUnchangedTransition() and provide `evidence`');
  const texts = [patch.summary, patch.evidence, patch.limitations].flat();
  require(!texts.some((text) =>
    String(text).includes('TODO'),
  ), 'replace all texts that are marked with TODO');
  return problems;
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isHttpsUrl(value: unknown): boolean {
  return typeof value === 'string' && URL.canParse(value) && new URL(value).protocol === 'https:';
}

function isPackFormat(value: unknown): value is PackFormat {
  const isPart = (part: unknown) => Number.isInteger(part) && (part as number) >= 0;
  return isPart(value) || (Array.isArray(value) && value.length === 2 && value.every(isPart));
}
