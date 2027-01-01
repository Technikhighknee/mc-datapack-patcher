import data from '../../generated/registries.json' with { type: 'json' };
import { Registries } from './registries.ts';
import type { RegistryData } from './registry-data.ts';

const registryData = data as unknown as RegistryData;
const registries = new Map<string, Registries>();

/** The official registries of a Minecraft version, or undefined for unknown versions. */
export function registriesOf(version: string): Registries | undefined {
  if (!registryData.versions.includes(version)) return undefined;
  const existing = registries.get(version) ?? new Registries(registryData, version);
  registries.set(version, existing);
  return existing;
}
