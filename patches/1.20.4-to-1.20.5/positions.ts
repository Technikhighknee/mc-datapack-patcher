import { asNumber, type DataValue, isObject, Literal } from '#patch-api';
import type { Conversion } from './conversion.ts';
import { isMacro } from './snbt.ts';

/** Converts a block position from `{X:1,Y:2,Z:3}` to `[I;1,2,3]`. */
export function convertPosition(position: DataValue, { report, isFilter }: Conversion): DataValue {
  if (!isObject(position) || !('X' in position || 'Y' in position || 'Z' in position)) {
    return position;
  }
  const coordinates = [position.X, position.Y, position.Z].map((coordinate) => {
    if (isMacro(coordinate)) return coordinate.text;
    const number = asNumber(coordinate);
    return number === undefined ? undefined : String(Math.trunc(number));
  });
  if (isFilter && coordinates.includes(undefined)) {
    report.unsupported(
      'Block positions are now arrays such as `[I;1,2,3]`, so a check needs all three coordinates.',
    );
    return position;
  }
  return new Literal(`[I;${coordinates.map((coordinate) => coordinate ?? '0').join(',')}]`);
}
