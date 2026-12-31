import { type DataObject, isObject, withoutDefaultNamespace } from '#patch-api';

const WRAPPED_PROVIDERS = new Set([
  'biased_to_bottom',
  'clamped',
  'clamped_normal',
  'trapezoid',
  'uniform',
]);

/** `{"type":"uniform","value":{"min_inclusive":0,...}}` no longer has the inner object. */
export function unwrapNumberProvider(provider: DataObject): void {
  const { type, value } = provider;
  if (typeof type !== 'string' || !isObject(value)) return;
  if (!WRAPPED_PROVIDERS.has(withoutDefaultNamespace(type))) return;
  delete provider.value;
  Object.assign(provider, value);
}
