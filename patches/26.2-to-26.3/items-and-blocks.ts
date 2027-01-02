import {
  asNumber,
  type Change,
  components,
  type DataObject,
  type DataValue,
  type ItemComponents,
  isObject,
  type KnownPath,
  Literal,
  type Reporter,
  reference,
  renameKey,
  type,
  type Usage,
  withNamespace,
} from '#patch-api';

/** How data paths write the component. */
const POT_DECORATIONS = '"minecraft:pot_decorations"';
const POT_SIDES = ['back', 'left', 'right', 'front'];

/** Texts with these properties only work on signs that allow operator features. */
const OPERATOR_FEATURES = ['click_event', 'selector', 'score', 'nbt'];

/** The cooking time in ticks that recipes without `cookingtime` used to have. */
const DEFAULT_COOKING_TIMES: Record<string, number> = {
  'minecraft:smelting': 200,
  'minecraft:campfire_cooking': 100,
  'minecraft:smoking': 100,
  'minecraft:blasting': 100,
};

/** Smokers and blast furnaces are now twice as fast instead of having shorter recipes. */
const ACCELERATED_TYPES = ['minecraft:smoking', 'minecraft:blasting'];

const toInteger = { convert: (value: DataValue) => asInteger(value) ?? value };

export const itemAndBlockChanges: Change[] = [
  {
    title: 'The sides of decorated pots are named and contain items',
    at: components(),
    updateComponents: (items) => {
      const sherds = items.get('pot_decorations');
      if (sherds !== undefined) items.set('pot_decorations', convertSherds(sherds));
    },
    paths: { [POT_DECORATIONS]: pathsOfSides(POT_DECORATIONS) },
    mentions: ['pot_decorations'],
  },
  {
    title: 'The `sherds` of decorated pots are named and contain items',
    at: type('DecoratedPot'),
    update: (pot) => {
      if (pot.sherds !== undefined) pot.sherds = convertSherds(pot.sherds);
    },
    paths: { sherds: pathsOfSides('sherds') },
    mentions: ['sherds'],
  },
  {
    title:
      'The component `swing_animation` was split into `attack_animation` and `interact_animation`',
    at: components(),
    updateComponents: splitSwingAnimation,
    mentions: ['swing_animation'],
  },
  {
    title: 'The component `map_color` was removed',
    at: components(),
    updateComponents: (items, { report }) => {
      if (!items.mentions('map_color')) return;
      items.delete('map_color');
      items.delete('!map_color');
      report.info(
        'The component `map_color` was removed without a replacement, because maps no longer have a tinted overlay.',
      );
    },
    paths: {
      '"minecraft:map_color"': {
        isGone: true,
        advice:
          'The component `map_color` was removed, because maps no longer have a tinted overlay.',
      },
    },
    mentions: ['map_color'],
  },
  {
    title: 'Lists of item components contain the new components',
    at: reference('data_component_type'),
    becomes: {
      swing_animation: { ids: ['minecraft:attack_animation', 'minecraft:interact_animation'] },
      map_color: { ids: [] },
    },
  },
  {
    title: 'Trim materials refer to a palette',
    at: type('TrimMaterial'),
    update: (material, { report }) => convertTrimMaterial(material, report),
    mentions: ['asset_name', 'override_armor_assets'],
  },
  {
    title: 'Predicates for `potion_contents` name the tested `potions`',
    at: type('PotionTypeMatch'),
    replace: (potions) => ({ potions }),
    mentions: ['potion_contents'],
  },
  {
    title: 'Signs only run commands and show scores if `allow_op_features` is set',
    at: type('TextObject'),
    update: allowOperatorFeatures,
    mentions: OPERATOR_FEATURES,
  },
  {
    title: 'The times of furnaces are integers',
    at: type('Furnace'),
    values: {
      cooking_time_spent: toInteger,
      cooking_total_time: toInteger,
      lit_time_remaining: toInteger,
      lit_total_time: toInteger,
    },
  },
  {
    title: 'The time and fuel of brewing stands are integers',
    at: type('BrewingStand'),
    values: { BrewTime: toInteger, Fuel: toInteger },
  },
  {
    title: 'Cooking recipes need a `cookingtime`, and fast furnaces halve it',
    at: type('Recipe'),
    update: convertCookingTime,
    mentions: ['smelting', 'campfire_cooking', 'smoking', 'blasting'],
  },
];

function pathsOfSides(property: string): KnownPath {
  return {
    entries: POT_SIDES.map((side) => `${property}.${side}.id`),
    emptyEntry: 'minecraft:brick',
  };
}

function convertSherds(sherds: DataValue): DataValue {
  if (!Array.isArray(sherds)) return sherds;
  const sides = sherds.flatMap((sherd, index): [string, DataValue][] => {
    const side = POT_SIDES[index];
    // Bricks stood for sides without a pattern.
    const isBrick = typeof sherd === 'string' && withNamespace(sherd) === 'minecraft:brick';
    return side && !isBrick ? [[side, { id: sherd }]] : [];
  });
  return Object.fromEntries(sides);
}

function splitSwingAnimation(items: ItemComponents): void {
  if (!items.mentions('swing_animation')) return;
  const animation = items.get('swing_animation');
  items.rename('swing_animation', 'attack_animation');
  if (animation === undefined) items.markRemoved('interact_animation');
  else items.set('interact_animation', structuredClone(animation));
}

function allowOperatorFeatures(text: DataObject, { parents, runFirst }: Usage): void {
  if (!OPERATOR_FEATURES.some((key) => text[key] !== undefined)) return;
  const sign = parents.find(({ types }) => types.includes('Sign'))?.value;
  if (!sign) return;
  const isWritten = isObject(sign.front_text) || isObject(sign.back_text);
  if (isWritten) sign.allow_op_features ??= true;
  else runFirst?.('data modify block @s allow_op_features set value true');
}

/** Commands that compare block data only match if the number types are the same. */
function asInteger(value: DataValue): number | undefined {
  return value instanceof Literal ? asNumber(value) : undefined;
}

function convertCookingTime(recipe: DataObject): void {
  if (typeof recipe.type !== 'string') return;
  const recipeType = withNamespace(recipe.type);
  const defaultTime = DEFAULT_COOKING_TIMES[recipeType];
  if (defaultTime === undefined) return;
  const time = asNumber(recipe.cookingtime) ?? defaultTime;
  recipe.cookingtime = ACCELERATED_TYPES.includes(recipeType) ? time * 2 : time;
}

/** The trim material in a file or inside of an item component. */
function convertTrimMaterial(material: DataObject, report: Reporter): void {
  if (typeof material.asset_name === 'string') {
    renameKey(material, 'asset_name', 'palette_id');
    material.palette_id = `minecraft:trim/${material.palette_id}`;
  }
  if (material.override_armor_assets === undefined) return;
  delete material.override_armor_assets;
  report.warning(
    'Trim materials can no longer override colors for specific armor. Use `trim_overrides` in the equipment assets of your resource pack instead of `override_armor_assets`.',
  );
}
