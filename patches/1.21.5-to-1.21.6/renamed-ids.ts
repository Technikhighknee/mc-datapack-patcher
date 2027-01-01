/**
 * The sound of a removed leash knot plays the same files as `item.lead.untied`. The new sound
 * `item.lead.break` is a different one.
 */
export const SOUNDS: Record<string, string> = {
  'block.sand.wind': 'block.dry_grass.ambient',
  'entity.leash_knot.break': 'item.lead.untied',
  'entity.leash_knot.place': 'item.lead.tied',
};

const COLORS = [
  'black',
  'blue',
  'brown',
  'cyan',
  'gray',
  'green',
  'light_blue',
  'light_gray',
  'lime',
  'magenta',
  'orange',
  'pink',
  'purple',
  'red',
  'white',
  'yellow',
];

/** Vanilla advancements for dyeing beds and carpets moved to another recipe category. */
export const ADVANCEMENTS: Record<string, string> = Object.fromEntries(
  COLORS.flatMap((color) =>
    ['bed', 'carpet'].map((item) => [
      `recipes/building_blocks/dye_${color}_${item}`,
      `recipes/decorations/dye_${color}_${item}`,
    ]),
  ),
);
