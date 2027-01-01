import { type DataObject, type DataValue, isObject, isSameId } from '#patch-api';

const COOKING_TYPES = ['blasting', 'campfire_cooking', 'smelting', 'smoking'];

export function convertRecipe(recipe: DataValue): void {
  if (isObject(recipe)) convertResult(recipe);
}

function convertResult(recipe: DataObject): void {
  const { result, count } = recipe;
  if (typeof result === 'string') {
    const id = result;
    if (isSameId(recipe.type, 'stonecutting')) {
      delete recipe.count;
      recipe.result = { count: count ?? 1, id };
    } else if (COOKING_TYPES.some((type) => isSameId(recipe.type, type))) {
      recipe.result = { id };
    }
  } else if (isObject(result) && typeof result.item === 'string') {
    const { item, ...rest } = result;
    recipe.result = { ...rest, id: item as string };
  }
}
