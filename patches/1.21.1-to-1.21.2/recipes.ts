import { type DataValue, isObject, type Reporter } from '#patch-api';

const OPTIONAL_SMITHING_INGREDIENTS = ['template', 'base', 'addition'];

export function convertRecipe(recipe: DataValue, { report }: { report: Reporter }): void {
  if (!isObject(recipe)) return;
  if (isObject(recipe.key)) {
    for (const [symbol, ingredient] of Object.entries(recipe.key)) {
      recipe.key[symbol] = convertIngredient(ingredient!, report);
    }
  }
  if (Array.isArray(recipe.ingredients)) {
    recipe.ingredients = recipe.ingredients.map((item) => convertIngredient(item, report));
  }
  if (recipe.ingredient !== undefined) {
    recipe.ingredient = convertIngredient(recipe.ingredient, report);
  }
  for (const property of OPTIONAL_SMITHING_INGREDIENTS) {
    const ingredient = recipe[property];
    if (ingredient === undefined) continue;
    const isEmpty = Array.isArray(ingredient) && ingredient.length === 0;
    if (isEmpty) delete recipe[property];
    else recipe[property] = convertIngredient(ingredient, report);
  }
}

/** `{ "item": "a" }` becomes `"a"`, `{ "tag": "b" }` becomes `"#b"`, and lists hold plain ids. */
function convertIngredient(ingredient: DataValue, report: Reporter): DataValue {
  if (!Array.isArray(ingredient)) return convertChoice(ingredient);
  const choices = ingredient.map(convertChoice);
  if (choices.length === 0) {
    report.unsupported('Empty ingredients are no longer allowed.');
    return ingredient;
  }
  if (choices.length === 1) return choices[0]!;
  if (choices.some((choice) => typeof choice === 'string' && choice.startsWith('#'))) {
    report.unsupported(
      `An ingredient list contains tags, which is no longer allowed: ${choices.join(', ')}. Create an item tag that combines them.`,
    );
    return ingredient;
  }
  return choices;
}

function convertChoice(choice: DataValue): DataValue {
  if (!isObject(choice)) return choice;
  if (typeof choice.item === 'string') return choice.item;
  if (typeof choice.tag === 'string') return `#${choice.tag}`;
  return choice;
}
