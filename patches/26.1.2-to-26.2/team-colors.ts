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

export function spellColor(color: string): string {
  return COLOR_BY_LETTERS.get(lettersOf(color)) ?? color;
}

function lettersOf(color: string): string {
  return color.toLowerCase().replace(/[^a-z]/g, '');
}
