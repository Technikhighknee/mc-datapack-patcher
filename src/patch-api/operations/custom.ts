import type { PatchContext } from '../patch-context.ts';
import type { Operation } from '../patch-definition.ts';

/** An imperative operation for transformations that the declarative operations cannot express. */
export function customOperation(title: string, apply: (context: PatchContext) => void): Operation {
  return { title, apply };
}
