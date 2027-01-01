/**
 * Writes machine-readable compatibility information next to the built website:
 *
 * - `compatibility.json` for tools and agents
 * - `compatibility.svg` for the README, which therefore never has to change
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatPackFormat, type PatchCollection } from '../src/engine/index.ts';
import { findGapsToLatest, type Release } from '../src/engine/patches/coverage.ts';
import { describeChanges } from '../src/patch-api/patch-definition.ts';
import { loadPatches } from './lib/load-patches.ts';
import { loadReleases } from './lib/load-releases.ts';

const directory = process.argv[2];
if (!directory) throw new Error('Usage: node scripts/generate-compatibility.ts <directory>');

const patches = await loadPatches();
const releases = loadReleases();
writeFileSync(join(directory, 'compatibility.json'), renderJson(patches, releases));
writeFileSync(join(directory, 'compatibility.svg'), renderSvg(patches, releases));

function renderJson(collection: PatchCollection, allReleases: Release[]): string {
  const content = {
    versions: collection.versions,
    patches: collection.patches.map((patch) => ({
      id: patch.id,
      from: patch.from,
      to: patch.to,
      packFormat: {
        from: formatPackFormat(patch.packFormat.from),
        to: formatPackFormat(patch.packFormat.to),
      },
      compatibility: patch.compatibility,
      summary: patch.summary,
      operations: describeChanges(patch),
      limitations: patch.limitations,
      sources: patch.sources,
    })),
    missingTransitions: findGapsToLatest(collection, allReleases).map(({ from, to }) => ({
      from: from.id,
      to: to.id,
    })),
  };
  return `${JSON.stringify(content, null, 2)}\n`;
}

function renderSvg(collection: PatchCollection, allReleases: Release[]): string {
  const gaps = findGapsToLatest(collection, allReleases);
  const rows = [
    ...collection.patches.map(({ from, to, compatibility }) => ({
      transition: `${from} → ${to}`,
      status: compatibility as string,
      color: compatibility === 'verified' ? '#1f6b38' : '#825000',
    })),
    ...gaps.map(({ from, to }) => ({
      transition: `${from.id} → ${to.id}`,
      status: 'unavailable, contributions welcome',
      color: '#a92626',
    })),
  ];
  const lineHeight = 26;
  const height = rows.length * lineHeight + 16;
  const lines = rows.map(({ transition, status, color }, index) => {
    const y = index * lineHeight + 25;
    return `  <text x="16" y="${y}" fill="#1b2127">${transition}</text>\n  <text x="190" y="${y}" fill="${color}">${status}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="${height}" role="img" aria-label="Supported Minecraft version transitions" font-family="system-ui, sans-serif" font-size="14">
  <rect x="0.5" y="0.5" width="459" height="${height - 1}" rx="6" fill="#ffffff" stroke="#c9d0d5"/>
${lines.join('\n')}
</svg>
`;
}
