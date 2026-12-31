import { type Command, type DataValue, isObject, mapEmbeddedData } from '#patch-api';

/**
 * The sound of a removed leash knot plays the same files as `item.lead.untied`. The new sound
 * `item.lead.break` is a different one.
 */
export const SOUNDS: Record<string, string> = {
  'block.sand.wind': 'block.dry_grass.ambient',
  'entity.leash_knot.break': 'item.lead.untied',
  'entity.leash_knot.place': 'item.lead.tied',
};

/** Fields of components, biomes, enchantments and other resources that hold a sound event. */
export const SOUND_PROPERTIES = [
  'sound',
  'sound_id',
  'sound_event',
  'equip_sound',
  'block_sound',
  'disabled_sound',
  'ambient_sound',
  'break_sound',
  'minecraft:break_sound',
  'note_block_sound',
  'minecraft:note_block_sound',
];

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
      `minecraft:recipes/building_blocks/dye_${color}_${item}`,
      `minecraft:recipes/decorations/dye_${color}_${item}`,
    ]),
  ),
);

export const SAND_SOUND_TAG = {
  from: 'plays_ambient_desert_block_sounds',
  to: 'triggers_ambient_desert_sand_block_sounds',
};

/** A tag reference, optionally followed by block states or data as in `#tag[axis=x]`. */
const TAG_REFERENCE = new RegExp(`^#(minecraft:)?${SAND_SOUND_TAG.from}(?=[[{]|$)`);

const renameTag = (text: string) => text.replace(TAG_REFERENCE, `#$1${SAND_SOUND_TAG.to}`);

export function renameTagInData(value: DataValue): DataValue {
  if (typeof value === 'string') return renameTag(value);
  if (Array.isArray(value)) return value.map(renameTagInData);
  if (isObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (child !== undefined) value[key] = renameTagInData(child);
    }
  }
  return value;
}

export function renameTagInCommand(command: Command): void {
  command.args = command.args.map((argument, index) =>
    index < command.freeTextStart
      ? mapEmbeddedData(renameTag(argument), renameTagInData)
      : argument,
  );
}
