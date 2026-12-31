import { asNumber, type DataValue, isObject, withNamespace } from '#patch-api';

/** The cooking time in ticks that recipes without `cookingtime` used to have. */
const DEFAULT_COOKING_TIMES: Record<string, number> = {
  'minecraft:smelting': 200,
  'minecraft:campfire_cooking': 100,
  'minecraft:smoking': 100,
  'minecraft:blasting': 100,
};

/** Smokers and blast furnaces are now twice as fast instead of having shorter recipes. */
const ACCELERATED_TYPES = ['minecraft:smoking', 'minecraft:blasting'];

export function convertCookingTime(recipe: DataValue): void {
  if (!isObject(recipe) || typeof recipe.type !== 'string') return;
  const type = withNamespace(recipe.type);
  const defaultTime = DEFAULT_COOKING_TIMES[type];
  if (defaultTime === undefined) return;
  const time = asNumber(recipe.cookingtime) ?? defaultTime;
  recipe.cookingtime = ACCELERATED_TYPES.includes(type) ? time * 2 : time;
}
