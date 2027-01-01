import { registriesOf } from '../../minecraft/official-registries.ts';
import type { PackFormat } from '../../patch-api/patch-definition.ts';
import type { DatapackFiles } from '../datapack-files.ts';
import {
  includesFormat,
  METADATA_PATH,
  readPackMetadata,
  removeOverlays,
} from '../pack-metadata.ts';
import type { Patch } from '../patches/patch-collection.ts';
import type { Origins } from './changes.ts';
import type { DiagnosticLog } from './diagnostics.ts';

/** The game only reads files with the extension it expects. */
const DISABLED = '.disabled';

/**
 * Keeps content inactive that the source version does not use, but that would become active on
 * the way to the target version. Authors include such content for other versions, so it does not
 * belong to the behavior that is migrated, and its format is unknown.
 */
export function disableInactiveContent(
  files: DatapackFiles,
  path: readonly Patch[],
  diagnostics: DiagnosticLog,
): { files: DatapackFiles; origins: Origins } {
  const first = path[0]!;
  const result = new Map(files);
  const origins = new Map([...files.keys()].map((file) => [file, file] as const));

  const { overlays } = readPackMetadata(files);
  const formats = path.map((patch) => patch.packFormat.to);
  const isActive = (overlay: (typeof overlays)[number]) =>
    includesFormat(overlay.range, first.packFormat.from);
  const activated = overlays.filter(
    (overlay) =>
      !isActive(overlay) && formats.some((format) => includesFormat(overlay.range, format)),
  );
  if (activated.length > 0) {
    const directories = activated.map(({ directory }) => directory);
    result.set(METADATA_PATH, removeOverlays(files.get(METADATA_PATH)!, directories));
    for (const directory of directories) {
      diagnostics
        .reporterFor(METADATA_PATH)
        .warning(
          `Minecraft ${first.from} does not use the overlay "${directory}", which was made for other versions. It was removed from the list of overlays, because it would replace parts of the migrated datapack. Its files are still included.`,
        );
    }
  }

  const roots = activeRoots(files, first.packFormat.from);
  const isIgnored = (directory: string) =>
    registriesOf(first.from)?.readsDirectory(directory) === false;
  const isReadLater = (directory: string) =>
    path.some((patch) => registriesOf(patch.to)?.readsDirectory(directory));
  for (const file of files.keys()) {
    const directory = findDirectory(file, roots);
    if (!directory || !isIgnored(directory) || !isReadLater(directory)) continue;
    const target = file + DISABLED;
    result.set(target, files.get(file)!);
    result.delete(file);
    origins.delete(file);
    origins.set(target, file);
    diagnostics
      .reporterFor(target)
      .warning(
        `Minecraft ${first.from} does not read the directory \`${directory}\`, so this file had no effect. It was disabled, because newer versions would load it. If the datapack was made for a newer version, select that version as the original one.`,
      );
  }
  return { files: result, origins };
}

/** Where a version reads data from: the pack itself and the overlays for its format. */
export function activeRoots(files: DatapackFiles, format: PackFormat): string[] {
  const { overlays } = readPackMetadata(files);
  const active = overlays.filter(({ range }) => includesFormat(range, format));
  return ['', ...active.map(({ directory }) => `${directory}/`)];
}

/** The registry directory of a file, e.g. `recipe` or `tags/item`. */
export function findDirectory(path: string, roots: readonly string[]): string | undefined {
  const root = roots.findLast((candidate) => path.startsWith(`${candidate}data/`));
  if (root === undefined) return undefined;
  const segments = path.slice(root.length).split('/').slice(2, -1);
  let length = 1;
  while (['tags', 'worldgen'].includes(segments[length - 1]!)) length++;
  return segments.length < length ? undefined : segments.slice(0, length).join('/');
}
