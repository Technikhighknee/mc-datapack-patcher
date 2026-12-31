import { type DataObject, renameKey } from '#patch-api';

/** Converts noise parameters, which occur in their own files and inline. */
export function convertNoise(noise: DataObject): void {
  const { firstOctave, amplitudes } = noise;
  if (firstOctave === undefined || !Array.isArray(amplitudes)) return;
  renameKey(noise, 'firstOctave', 'base_octave');
  renameKey(noise, 'amplitudes', 'amplitude_modifiers');
  noise.octave_count = amplitudes.length;
  // Keeps the output range of the previous format.
  noise.normalize = 'legacy';
}
