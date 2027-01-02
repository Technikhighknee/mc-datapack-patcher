import { type DataObject, isObject } from '../formats/data.ts';
import { withoutDefaultNamespace } from '../patch-api/identifiers.ts';

const WRAPPED_PROVIDERS = new Set([
  'biased_to_bottom',
  'clamped',
  'clamped_normal',
  'trapezoid',
  'uniform',
]);

/** `{"type":"uniform","value":{"min_inclusive":0,...}}` has no inner object since 1.20.5. */
export function unwrapNumberProvider(provider: DataObject): void {
  const { type, value } = provider;
  if (typeof type !== 'string' || !isObject(value)) return;
  if (!WRAPPED_PROVIDERS.has(withoutDefaultNamespace(type))) return;
  delete provider.value;
  Object.assign(provider, value);
}
