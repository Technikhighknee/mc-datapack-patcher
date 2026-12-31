import { type Command, createIdMapper, type DataObject } from '#patch-api';

const renameRecipe = createIdMapper({ sugar: 'sugar_from_sugar_cane' });

/** `/recipe (give|take) <targets> <recipe>` */
export function renameSugarRecipeArgument({ args }: Command): void {
  const recipe = args[2];
  if (recipe !== undefined) args[2] = renameRecipe(recipe) ?? recipe;
}

/** The trigger `recipe_unlocked` has a `recipe`, and rewards have a list of `recipes`. */
export function renameSugarRecipe(object: DataObject): void {
  const { recipe, recipes } = object;
  if (typeof recipe === 'string') object.recipe = renameRecipe(recipe) ?? recipe;
  if (Array.isArray(recipes)) {
    object.recipes = recipes.map((id) => (typeof id === 'string' && renameRecipe(id)) || id);
  }
}
