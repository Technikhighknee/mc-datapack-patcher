import { formatRange } from '../../engine/index.ts';
import { patches } from '../patches.ts';
import type { PackInspection } from '../worker-protocol.ts';

export interface Selection {
  from: string;
  to: string;
}

/** Preselects the source version only if the metadata leaves no doubt. */
export function initialSelection({ candidates }: PackInspection): Selection {
  return withSource(candidates.length === 1 ? candidates[0]! : '');
}

function withSource(from: string): Selection {
  return { from, to: patches.targetsFrom(from).at(-1) ?? '' };
}

export function VersionSelection(props: {
  inspection: PackInspection;
  value: Selection;
  onChange: (selection: Selection) => void;
}) {
  const { inspection, value, onChange } = props;
  const { candidates } = inspection;
  const others = patches.sourceVersions.filter((version) => !candidates.includes(version));
  const targets = patches.targetsFrom(value.from);

  return (
    <div>
      <p id="format-hint">{describeFormat(inspection)}</p>
      <div class="version-fields">
        <label>
          Original version
          <select
            value={value.from}
            aria-describedby="format-hint"
            onChange={(event) => onChange(withSource(event.currentTarget.value))}
          >
            <option value="" disabled>
              Select a version
            </option>
            {candidates.length > 0 && (
              <optgroup label="Matches the pack format">{candidates.map(renderOption)}</optgroup>
            )}
            <optgroup label={candidates.length > 0 ? 'Other versions' : 'Supported versions'}>
              {others.map(renderOption)}
            </optgroup>
          </select>
        </label>
        <label>
          Target version
          <select
            value={value.to}
            disabled={targets.length === 0}
            onChange={(event) => onChange({ ...value, to: event.currentTarget.value })}
          >
            {targets.length === 0 && <option value="">Select the original version first</option>}
            {targets.toReversed().map(renderOption)}
          </select>
        </label>
      </div>
    </div>
  );
}

function renderOption(version: string) {
  return (
    <option key={version} value={version}>
      {version}
    </option>
  );
}

function describeFormat({ formats, candidates }: PackInspection): string {
  const format = `The pack declares format ${formatRange(formats)}`;
  if (candidates.length === 0) {
    return `${format}, which matches no supported version. Only continue if you know the original version.`;
  }
  if (candidates.length === 1) return `${format}, which matches Minecraft ${candidates[0]}.`;
  return `${format}, which matches ${candidates.join(', ')}. Select the version the pack was made for.`;
}
