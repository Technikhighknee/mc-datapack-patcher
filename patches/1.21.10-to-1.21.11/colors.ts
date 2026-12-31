import type { DataValue } from '#patch-api';

/** Colors were integers. Environment attributes are written as `#rrggbb`. */
export function toHexColor(value: DataValue): DataValue {
  if (typeof value !== 'number') return value;
  return `#${(value & 0xffffff).toString(16).padStart(6, '0')}`;
}

/** Multiplies the channels of an integer color. */
export function darken(value: DataValue, factor: number): DataValue {
  if (typeof value !== 'number') return value;
  const channel = (shift: number) => Math.floor(((value >> shift) & 0xff) * factor) << shift;
  return channel(16) | channel(8) | channel(0);
}
