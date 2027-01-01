import { type Change, type DataObject, renameKey, type } from '#patch-api';

export const noiseChange: Change = {
  title: 'Noise parameters describe their octaves with other fields',
  at: type('NoiseParameters'),
  update: convertNoise,
  mentions: ['firstOctave'],
};

/** Converts noise parameters, which occur in their own files and inline. */
function convertNoise(noise: DataObject): void {
  const { firstOctave, amplitudes } = noise;
  if (firstOctave === undefined || !Array.isArray(amplitudes)) return;
  renameKey(noise, 'firstOctave', 'base_octave');
  renameKey(noise, 'amplitudes', 'amplitude_modifiers');
  noise.octave_count = amplitudes.length;
  // Keeps the output range of the previous format.
  noise.normalize = 'legacy';
}
