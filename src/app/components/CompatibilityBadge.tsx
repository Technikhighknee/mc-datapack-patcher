import type { Compatibility } from '../../patch-api/index.ts';

const EXPLANATIONS: Record<Compatibility, string> = {
  verified: 'Every documented breaking change is migrated or reported.',
  partial: 'Known limitations apply. See the patch documentation.',
};

export function CompatibilityBadge({ value }: { value: Compatibility }) {
  return (
    <span class={`badge badge-${value}`} title={EXPLANATIONS[value]}>
      {value}
    </span>
  );
}
