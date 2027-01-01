import { asNumber, type Change, Literal, type, type ValueChange } from '#patch-api';

function limited(maximum: number, description: string): ValueChange {
  return {
    convert(value, { isPattern, report }) {
      const number = asNumber(value);
      if (isPattern || number === undefined || number <= maximum) return value;
      report.warning(
        `${description} is limited to ${maximum} now, so the datapack uses it instead of ${number}.`,
      );
      // Text such as `40f` keeps its kind of number.
      const suffix = value instanceof Literal ? (/[a-z]$/i.exec(value.text)?.[0] ?? '') : '';
      return suffix === '' ? maximum : new Literal(maximum + suffix);
    },
  };
}

export const limitChanges: Change[] = [
  {
    title: 'Slimes and magma cubes have a maximum size',
    at: type('CubeMob'),
    values: { Size: limited(126, 'The `Size` of slimes') },
  },
  {
    title: 'Area effect clouds have a maximum radius',
    at: type('AreaEffectCloud'),
    values: { Radius: limited(32, 'The `Radius` of area effect clouds') },
  },
  {
    title: 'The explosions of fireballs have a maximum power',
    at: [type('LargeFireball'), type('Ghast')],
    values: { ExplosionPower: limited(127, 'The `ExplosionPower` of fireballs') },
  },
];
