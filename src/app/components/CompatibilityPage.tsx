import { useEffect } from 'preact/hooks';
import releases from '../../../generated/minecraft-releases.json';
import { formatPackFormat, type Patch, pathCompatibility } from '../../engine/index.ts';
import { findGapsToLatest, findMissingTransitions } from '../../engine/patches/coverage.ts';
import { describeChanges } from '../../patch-api/patch-definition.ts';
import { patches } from '../patches.ts';
import { CONTRIBUTING_URL, patchSourceUrl } from '../project-links.ts';
import { CompatibilityBadge } from './CompatibilityBadge.tsx';
import { Layout } from './Layout.tsx';
import { RichText } from './RichText.tsx';

/** Generated entirely from the registered patches and the official release list. */
export function CompatibilityPage() {
  // The content is rendered after the browser tried to scroll to the anchor.
  useEffect(() => {
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, []);

  return (
    <Layout page="compatibility">
      <h1>Compatibility</h1>
      <p class="lead">
        This page is generated from the patches in the repository. Select a version to see what its
        patch does.
      </p>
      <dl class="definitions">
        <dt>
          <CompatibilityBadge value="verified" />
        </dt>
        <dd>Every documented breaking change is migrated or reported to you.</dd>
        <dt>
          <CompatibilityBadge value="partial" />
        </dt>
        <dd>Some documented breaking changes are not detected. They are listed as limitations.</dd>
        <dt>
          <span class="badge badge-unavailable">unavailable</span>
        </dt>
        <dd>There is no patch yet, so no upgrade can pass this version.</dd>
      </dl>
      <MissingTransitions />
      <Matrix />
      <h2>Patches</h2>
      {patches.patches.map((patch) => (
        <PatchDocumentation key={patch.id} patch={patch} />
      ))}
    </Layout>
  );
}

function MissingTransitions() {
  const gaps = findGapsToLatest(patches, releases);
  const older = findMissingTransitions(patches, releases).length - gaps.length;
  return (
    <section aria-labelledby="missing">
      <h2 id="missing">Missing transitions</h2>
      {gaps.length === 0 ? (
        <p>
          Every release from {patches.versions[0]} to {releases.at(-1)!.id} is covered.
        </p>
      ) : (
        <>
          <p>
            These patches are needed to reach the latest release.{' '}
            <a href={CONTRIBUTING_URL}>Learn how to contribute one.</a>
          </p>
          <ul class="missing">
            {gaps.map(({ from, to }) => (
              <li key={to.id}>
                {from.id} → {to.id}
              </li>
            ))}
          </ul>
        </>
      )}
      {older > 0 && (
        <p>
          Older transitions since {releases[0]!.id} that are not covered either: {older}
        </p>
      )}
    </section>
  );
}

function Matrix() {
  const targets = patches.versions.filter((version) =>
    patches.patches.some((patch) => patch.to === version),
  );
  return (
    <section aria-labelledby="matrix">
      <h2 id="matrix">Supported upgrades</h2>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable regions must be focusable */}
      <section class="table-scroll" tabIndex={0} aria-label="Compatibility matrix">
        <table class="matrix">
          <thead>
            <tr>
              <th scope="col">From \ To</th>
              {targets.map((version) => (
                <th key={version} scope="col">
                  {version}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {patches.sourceVersions.map((from) => (
              <tr key={from}>
                <th scope="row">{from}</th>
                {targets.map((to) => (
                  <MatrixCell key={to} from={from} to={to} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}

function MatrixCell({ from, to }: { from: string; to: string }) {
  const path = patches.findPath(from, to);
  if (!path) return <td />;
  const compatibility = pathCompatibility(path);
  return <td class={`cell-${compatibility}`}>{compatibility}</td>;
}

function PatchDocumentation({ patch }: { patch: Patch }) {
  const { from, to } = patch.packFormat;
  return (
    <article class="patch" id={patch.id}>
      <h3>
        <a href={`#${patch.id}`}>
          {patch.from} → {patch.to}
        </a>{' '}
        <CompatibilityBadge value={patch.compatibility} />
      </h3>
      <p>
        <RichText text={patch.summary} />
      </p>
      <p>
        Data pack format {formatPackFormat(from)} → {formatPackFormat(to)}
      </p>
      {patch.evidence && (
        <p>
          <strong>Why nothing has to change:</strong> <RichText text={patch.evidence} />
        </p>
      )}
      <TextList title="What it does" items={describeChanges(patch)} />
      <TextList title="Known limitations" items={patch.limitations} />
      <h4>Sources</h4>
      <ul>
        {patch.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url}>{source.title}</a>
          </li>
        ))}
        <li>
          <a href={patchSourceUrl(patch.id)}>Patch source code</a>
        </li>
      </ul>
    </article>
  );
}

function TextList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <h4>{title}</h4>
      <ul>
        {items.map((item) => (
          <li key={item}>
            <RichText text={item} />
          </li>
        ))}
      </ul>
    </>
  );
}
