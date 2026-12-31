/**
 * The time of a dimension with `fixed_time` used to be an input of these formulas. Now only their
 * results can be configured. Mojang's timeline `minecraft:day` contains the same curves.
 */
export interface Sky {
  sky_color: string;
  fog_color: string;
  cloud_color: string;
  sky_light_color: string;
  sky_light_factor: number;
  sky_light_level: number;
  star_brightness: number;
  sun_angle: number;
  moon_angle: number;
  star_angle: number;
  sunrise_sunset_color: string | undefined;
  turtle_egg_hatch_chance: number;
}

export const UNCHANGED_COLOR = '#ffffff';
/** The color that dimensions with clouds now have to define, as in `minecraft:overworld`. */
const CLOUD_ALPHA = 0.8;

export function skyAt(time: number): Sky {
  const sunPosition = sunPositionAt(time);
  const sunHeight = Math.cos(sunPosition * 2 * Math.PI);
  const daylight = clamp(sunHeight * 2 + 0.5);
  const lightmap = clamp(sunHeight * 2 + 0.2) * 0.8 + 0.2;
  const tint = mix(lightmap, 1, 0.35);
  const isHatching = sunPosition > 0.65 && sunPosition < 0.69;
  return {
    sky_color: color([daylight, daylight, daylight]),
    fog_color: color([mix(0.06, 1, daylight), mix(0.06, 1, daylight), mix(0.09, 1, daylight)]),
    cloud_color: color([
      CLOUD_ALPHA,
      mix(0.1, 1, daylight),
      mix(0.1, 1, daylight),
      mix(0.15, 1, daylight),
    ]),
    sky_light_color: color([tint, tint, 1]),
    sky_light_factor: round(mix(0.05, 1, lightmap)),
    sky_light_level: 15 - Math.trunc((1 - clamp(sunHeight * 2 + 0.5)) * 11),
    star_brightness: round(clamp(0.75 - sunHeight * 2) ** 2 * 0.5),
    sun_angle: round(sunPosition * 360),
    moon_angle: round((sunPosition * 360 + 180) % 360),
    star_angle: round(sunPosition * 360),
    sunrise_sunset_color: sunriseColor(sunHeight),
    turtle_egg_hatch_chance: isHatching ? 1 : 0.002,
  };
}

/** The position on the circle of the day: 0 is noon, 0.5 is midnight. */
function sunPositionAt(time: number): number {
  const day = (((time / 24000 - 0.25) % 1) + 1) % 1;
  const eased = 0.5 - Math.cos(day * Math.PI) / 2;
  return day + (eased - day) / 3;
}

function sunriseColor(sunHeight: number): string | undefined {
  if (Math.abs(sunHeight) > 0.4) return undefined;
  const progress = (sunHeight / 0.4) * 0.5 + 0.5;
  const alpha = (1 - (1 - Math.sin(progress * Math.PI)) * 0.99) ** 2;
  return color([alpha, progress * 0.3 + 0.7, progress ** 2 * 0.7 + 0.2, 0.2]);
}

function clamp(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function color(channels: number[]): string {
  const hex = channels.map((channel) =>
    Math.floor(channel * 255)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${hex.join('')}`;
}
