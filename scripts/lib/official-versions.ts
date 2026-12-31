import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  findCentralDirectory,
  readCentralDirectory,
  type ZipEntry,
} from '../../src/engine/archive/central-directory.ts';
import { extractEntry } from '../../src/engine/archive/read-archive.ts';
import type { PackFormat } from '../../src/patch-api/patch-definition.ts';
import { CACHE_DIRECTORY } from './paths.ts';

/** Mojang's list of all versions. It is the only source for release identifiers and their order. */
const MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';

/** Servers before 1.14 do not contain `version.json`. All of them use this format. */
const FORMAT_BEFORE_VERSION_INFO = 4;

interface ManifestVersion {
  id: string;
  type: string;
  url: string;
  releaseTime: string;
}

interface Download {
  url: string;
  sha1: string;
  size: number;
}

export async function fetchManifest(): Promise<ManifestVersion[]> {
  const manifest = (await fetchJson(MANIFEST_URL)) as { versions: ManifestVersion[] };
  return manifest.versions;
}

/** Downloads the official server and verifies its checksum. Repeated calls use a cache. */
export async function downloadServer(version: string): Promise<string> {
  const { url, sha1 } = await findServerDownload(version);
  const path = join(CACHE_DIRECTORY, 'servers', `${version}.jar`);
  const isValid = (bytes: Uint8Array) => createHash('sha1').update(bytes).digest('hex') === sha1;
  if (existsSync(path) && isValid(readFileSync(path))) return path;
  const bytes = new Uint8Array(await (await fetchOk(url)).arrayBuffer());
  if (!isValid(bytes)) throw new Error(`The server download for ${version} is corrupted`);
  mkdirSync(join(CACHE_DIRECTORY, 'servers'), { recursive: true });
  writeFileSync(path, bytes);
  return path;
}

/**
 * Reads the data pack format from `version.json` inside the official server JAR. Only the
 * required parts of the file are downloaded.
 */
export async function fetchOfficialPackFormat(version: string): Promise<PackFormat> {
  const { url, size } = await findServerDownload(version);
  const directoryStart = findCentralDirectory(await fetchRange(url, size - 1024, size - 1));
  const directory = await fetchRange(url, directoryStart, size - 1);
  const entry = readCentralDirectory(directory, directoryStart).find(
    ({ name }) => name === 'version.json',
  );
  if (!entry) return FORMAT_BEFORE_VERSION_INFO;
  return parsePackFormat(JSON.parse(await fetchEntry(url, entry, size)));
}

export function parsePackFormat(versionInfo: {
  pack_version: number | { data?: number; data_major?: number; data_minor?: number };
}): PackFormat {
  if (typeof versionInfo.pack_version === 'number') return versionInfo.pack_version;
  const { data, data_major, data_minor } = versionInfo.pack_version;
  if (data !== undefined) return data;
  if (data_major === undefined) throw new Error('version.json does not contain a data pack format');
  return [data_major, data_minor ?? 0];
}

async function fetchEntry(url: string, entry: ZipEntry, archiveSize: number): Promise<string> {
  const headerAllowance = 1024;
  const start = entry.headerOffset;
  const end = Math.min(start + headerAllowance + entry.compressedSize, archiveSize) - 1;
  const bytes = await fetchRange(url, start, end);
  return new TextDecoder().decode(extractEntry(bytes, entry, start));
}

async function findServerDownload(version: string): Promise<Download> {
  const entry = (await fetchManifest()).find(({ id }) => id === version);
  if (!entry) throw new Error(`Minecraft ${version} does not exist in the official manifest`);
  const details = (await fetchJson(entry.url)) as { downloads: { server?: Download } };
  if (!details.downloads.server) throw new Error(`Minecraft ${version} has no official server`);
  return details.downloads.server;
}

async function fetchRange(url: string, start: number, end: number): Promise<Uint8Array> {
  const response = await fetchOk(url, { headers: { Range: `bytes=${start}-${end}` } });
  if (response.status !== 206) throw new Error('The download server ignored the requested range');
  return new Uint8Array(await response.arrayBuffer());
}

async function fetchJson(url: string): Promise<unknown> {
  return (await fetchOk(url)).json();
}

async function fetchOk(url: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url} responded with status ${response.status}`);
  return response;
}

const PATCH_NOTES_URL = 'https://launchercontent.mojang.com/v2/';

/** Mojang publishes the patch notes of every version for the launcher. */
export async function findPatchNotesUrl(version: string): Promise<string> {
  const notes = (await fetchJson(`${PATCH_NOTES_URL}javaPatchNotes.json`)) as {
    entries: { version: string; contentPath: string }[];
  };
  const entry = notes.entries.find((candidate) => candidate.version === version);
  return entry
    ? PATCH_NOTES_URL + entry.contentPath
    : `https://minecraft.wiki/w/Java_Edition_${version}`;
}
