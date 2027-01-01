import { type DataObject, isObject } from '../formats/data.ts';
import { parseJson, stringifyJson } from '../formats/json.ts';
import { DataSyntaxError } from '../formats/text-scanner.ts';
import type { DatapackFiles } from './datapack-files.ts';
import { DatapackError } from './errors.ts';
import { METADATA_PATH } from './pack-metadata.ts';

export interface RepairedArchive {
  files: DatapackFiles;
  /** What had to be corrected, as complete sentences. */
  repairs: string[];
}

/**
 * Corrects mistakes because of which no version of Minecraft recognizes the datapack, as long as
 * it is obvious what was meant. Otherwise, it explains the problem to the user.
 */
export function repairArchive(files: DatapackFiles): RepairedArchive {
  const repairs: string[] = [];
  let repaired = files;
  if (!files.has(METADATA_PATH)) {
    const folder = findDatapackFolder(files);
    const prefix = `${folder}/`;
    const inside = [...files].filter(([path]) => path.startsWith(prefix));
    repaired = new Map(inside.map(([path, content]) => [path.slice(prefix.length), content]));
    const omitted = files.size - inside.length;
    repairs.push(
      `The datapack was inside the folder "${folder}", where Minecraft does not find it. The upgraded archive has ${METADATA_PATH} at the top level.${omitted > 0 ? ` It does not contain the ${omitted} files outside of that folder.` : ''}`,
    );
  }
  const metadata = new TextDecoder().decode(repaired.get(METADATA_PATH)!);
  const replacement = repairMetadata(metadata);
  if (replacement) {
    const content = new TextEncoder().encode(`${stringifyJson(replacement, '  ')}\n`);
    repaired = new Map([...repaired, [METADATA_PATH, content]]);
    repairs.push(
      `${METADATA_PATH} was not valid JSON, so Minecraft could not load the datapack. It was written again with the same pack format and description.`,
    );
  }
  return { files: repaired, repairs };
}

function findDatapackFolder(files: DatapackFiles): string {
  const paths = [...files.keys()].filter((path) => !path.startsWith('__MACOSX/'));
  const folders = paths
    .filter((path) => path.endsWith(`/${METADATA_PATH}`))
    .map((path) => path.slice(0, -METADATA_PATH.length - 1));
  if (folders.length === 0) {
    throw new DatapackError(
      `This archive is not a datapack: it does not contain ${METADATA_PATH}.`,
    );
  }
  // Archives often contain the matching resource pack as well.
  const datapacks = folders.filter((folder) =>
    paths.some((path) => path.startsWith(`${folder}/data/`)),
  );
  if (datapacks.length === 1) return datapacks[0]!;
  const names = (datapacks.length > 0 ? datapacks : folders).map((folder) => `"${folder}"`);
  throw new DatapackError(
    datapacks.length > 1
      ? `This archive contains several datapacks: ${names.join(', ')}. Create a separate ZIP of the contents of each folder.`
      : `This archive does not contain a datapack: there is no folder \`data\` next to ${METADATA_PATH} in ${names.join(', ')}.`,
  );
}

/** Returns new metadata if the text is invalid, but still states everything that matters. */
function repairMetadata(text: string): DataObject | undefined {
  try {
    const { value } = parseJson(text);
    if (isObject(value)) return undefined;
  } catch (error) {
    if (!(error instanceof DataSyntaxError)) throw error;
    const format = /"pack_format"\s*:\s*(\d+)/.exec(text)?.[1];
    // Overlays and filters decide what the datapack does, so they must not get lost.
    if (!format || /"(?:overlays|filter)"/.test(text)) return undefined;
    const description = /"description"\s*:\s*("(?:[^"\\\n]|\\.)*")/.exec(text)?.[1];
    return {
      pack: {
        pack_format: Number(format),
        description: description ? readString(description) : '',
      },
    };
  }
  return undefined;
}

function readString(json: string): string {
  try {
    return String(JSON.parse(json));
  } catch {
    return '';
  }
}
