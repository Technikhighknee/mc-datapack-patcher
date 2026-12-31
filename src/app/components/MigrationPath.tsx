import { pathCompatibility } from '../../engine/index.ts';
import { patches } from '../patches.ts';
import { CompatibilityBadge } from './CompatibilityBadge.tsx';
import type { Selection } from './VersionSelection.tsx';

export function MigrationPath({ selection }: { selection: Selection }) {
  const path = patches.findPath(selection.from, selection.to) ?? [];
  const limitations = path.filter((patch) => patch.limitations.length > 0);
  return (
    <div>
      <p>
        {path.length === 1 ? 'One patch is' : `${path.length} patches are`} applied in this order.
        Overall compatibility: <CompatibilityBadge value={pathCompatibility(path)} />
      </p>
      <ol class="path">
        {path.map((patch) => (
          <li key={patch.id}>
            <a href={`./compatibility.html#${patch.id}`}>
              {patch.from} → {patch.to}
            </a>
            <span>{patch.operations.length === 0 ? 'No changes required' : patch.summary}</span>
            <CompatibilityBadge value={patch.compatibility} />
          </li>
        ))}
      </ol>
      {limitations.length > 0 && (
        <details>
          <summary>Known limitations on this path</summary>
          {limitations.map((patch) => (
            <section key={patch.id}>
              <h3>
                {patch.from} → {patch.to}
              </h3>
              <ul>
                {patch.limitations.map((limitation) => (
                  <li key={limitation}>{limitation}</li>
                ))}
              </ul>
            </section>
          ))}
        </details>
      )}
    </div>
  );
}
