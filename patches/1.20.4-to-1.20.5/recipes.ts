import { type DataObject, type DataValue, isObject, isSameId } from '#patch-api';
import { currentItemId, currentItemTag } from './identifiers.ts';

const COOKING_TYPES = ['blasting', 'campfire_cooking', 'smelting', 'smoking'];

export function convertRecipe(recipe: DataValue): void {
  if (!isObject(recipe)) return;
  convertResult(recipe);
  if (isObject(recipe.key)) Object.values(recipe.key).forEach(renameIngredient);
  for (const property of ['ingredient', 'ingredients', 'template', 'base', 'addition']) {
    renameIngredient(recipe[property]);
  }
}

function convertResult(recipe: DataObject): void {
  const { result, count } = recipe;
  if (typeof result === 'string') {
    const id = currentItemId(result);
    if (isSameId(recipe.type, 'stonecutting')) {
      delete recipe.count;
      recipe.result = { count: count ?? 1, id };
    } else if (COOKING_TYPES.some((type) => isSameId(recipe.type, type))) {
      recipe.result = { id };
    }
  } else if (isObject(result) && typeof result.item === 'string') {
    const { item, ...rest } = result;
    recipe.result = { ...rest, id: currentItemId(item as string) };
  }
}

function renameIngredient(ingredient: DataValue | undefined): void {
  if (Array.isArray(ingredient)) ingredient.forEach(renameIngredient);
  if (!isObject(ingredient)) return;
  if (typeof ingredient.item === 'string') ingredient.item = currentItemId(ingredient.item);
  if (typeof ingredient.tag === 'string') ingredient.tag = currentItemTag(ingredient.tag);
}
