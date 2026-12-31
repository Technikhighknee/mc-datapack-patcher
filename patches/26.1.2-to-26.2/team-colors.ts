import type { Command } from '#patch-api';

const COLORS = [
  'black',
  'dark_blue',
  'dark_green',
  'dark_aqua',
  'dark_red',
  'dark_purple',
  'gold',
  'gray',
  'dark_gray',
  'blue',
  'green',
  'aqua',
  'red',
  'light_purple',
  'yellow',
  'white',
  'reset',
];

/** Colors used to be matched by their letters only, so `DarkPurple` was `dark_purple`. */
const COLOR_BY_LETTERS = new Map(COLORS.map((color) => [lettersOf(color), color]));

/** `team modify <team> color <color>` and `waypoint modify <waypoint> color <color>` */
export function convertColorArgument(command: Command): void {
  const [action, , property, color] = command.args;
  if (action !== 'modify' || property !== 'color' || color === undefined) return;
  command.args[3] = COLOR_BY_LETTERS.get(lettersOf(color)) ?? color;
}

function lettersOf(color: string): string {
  return color.toLowerCase().replace(/[^a-z]/g, '');
}
