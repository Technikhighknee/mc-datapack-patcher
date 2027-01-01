import { type Change, reference } from '#patch-api';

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
  'yellow',
];

const COLOR_RECIPES = COLORS.flatMap((color) =>
  (
    [
      [`${color}_wool`, `dye_${color}_wool`, 'building_blocks'],
      [`${color}_bed_from_white_bed`, `dye_${color}_bed`, 'decorations'],
      [`${color}_carpet_from_white_carpet`, `dye_${color}_carpet`, 'decorations'],
    ] as const
  ).map(([from, to, category]) => ({ from, to, category })),
);

export const recipeNameChanges: Change[] = [
  {
    title: 'The recipes that dye wool, beds and carpets are called `dye_black_wool` and so on',
    at: reference('recipe'),
    rename: Object.fromEntries(COLOR_RECIPES.map(({ from, to }) => [from, to])),
  },
  {
    title: 'The advancements that unlock these recipes were renamed as well',
    at: reference('advancement'),
    rename: Object.fromEntries(
      COLOR_RECIPES.map(({ from, to, category }) => [
        `recipes/${category}/${from}`,
        `recipes/building_blocks/${to}`,
      ]),
    ),
  },
];
