import { asNumber, type ItemComponents, isObject } from '#patch-api';

const TICKS_PER_SECOND = 20;

/** Inline instruments now need a description and measure `use_duration` in seconds. */
export function convertInstrument(components: ItemComponents): void {
  const instrument = components.get('instrument');
  if (!isObject(instrument)) return;
  const ticks = asNumber(instrument.use_duration);
  if (ticks !== undefined) instrument.use_duration = ticks / TICKS_PER_SECOND;
  // Instruments had no description before, so an empty one keeps the tooltip as it was.
  instrument.description ??= { text: '' };
}
