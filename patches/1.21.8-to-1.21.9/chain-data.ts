import {
  createIdMapper,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  mapEmbeddedData,
  type Reporter,
  withoutDefaultNamespace,
} from '#patch-api';

/** The block, the item, the recipe and the item model share this id. */
export const CHAIN = { chain: 'iron_chain' };

export const RENAMED_ADVANCEMENT = {
  'recipes/decorations/chain': 'recipes/decorations/iron_chain',
};
export const RENAMED_LOOT_TABLE = { 'blocks/chain': 'blocks/iron_chain' };

const renameAny = createIdMapper({ ...CHAIN, ...RENAMED_ADVANCEMENT, ...RENAMED_LOOT_TABLE });

/** Fields that hold text or ids of other registries, which can look the same. */
const UNRELATED_FIELDS = new Set([
  'custom_name',
  'description',
  'fallback',
  'function',
  'insertion',
  'item_name',
  'lore',
  'storage',
  'text',
  'title',
  'translate',
]);

/** Fields that can only hold a block, an item or a recipe, so that `chain` is unambiguous. */
const ID_FIELDS = new Set([
  'addition',
  'base',
  'block',
  'block_state',
  'BlockState',
  'blocks',
  'ingredient',
  'ingredients',
  'input',
  'item',
  'item_model',
  'items',
  'material',
  'primary_items',
  'recipe',
  'recipes',
  'result',
  'stat',
  'supported_items',
  'template',
]);

/** Fields that hold an item stack, so that `{id:"chain"}` inside of them is an item. */
const ITEM_FIELDS = new Set([
  'body',
  'bundle_contents',
  'charged_projectiles',
  'chest',
  'feet',
  'head',
  'icon',
  'item',
  'Item',
  'Items',
  'items',
  'legs',
  'mainhand',
  'offhand',
  'result',
  'saddle',
  'SelectedItem',
  'use_remainder',
]);

/** Fields that hold a block state, so that `{Name:"chain"}` inside of them is a block. */
const BLOCK_STATE_FIELD = /state$|^default_(?:block|fluid)$/i;

/**
 * Renames the chain in JSON or SNBT.
 *
 * @param field The field that holds the value. Lists pass on the name of their own field.
 */
export function renameChain(value: DataValue, report: Reporter, field = ''): DataValue {
  if (typeof value === 'string') return renameText(value, report, field);
  if (Array.isArray(value)) return value.map((item) => renameChain(item, report, field));
  if (!isObject(value)) return value;
  renameIdOf(value, report, field);
  for (const [key, child] of Object.entries(value)) {
    if (child === undefined || (key === 'id' && isAttributeModifier(value))) continue;
    // The keys of a crafting pattern are symbols, and the values are ingredients.
    const childField = field === 'key' ? 'ingredient' : withoutDefaultNamespace(key);
    value[key] = renameChain(child, report, childField);
  }
  return value;
}

function renameText(text: string, report: Reporter, field: string): string {
  if (field === '' || UNRELATED_FIELDS.has(field)) return text;
  if (field === 'nbt') return mapEmbeddedData(text, (data) => renameChain(data, report));
  const isAmbiguous = text === 'chain' && !ID_FIELDS.has(field);
  return isAmbiguous ? text : (renameAny(text) ?? text);
}

/** Handles `chain` without a namespace, whose meaning depends on the other fields. */
function renameIdOf(object: DataObject, report: Reporter, field: string): void {
  if (object.name === 'chain' && isSameId(object.type, 'item')) object.name = CHAIN.chain;
  if (
    object.Name === 'chain' &&
    (object.Properties !== undefined || BLOCK_STATE_FIELD.test(field))
  ) {
    object.Name = CHAIN.chain;
  }
  if (object.id !== 'chain' || isAttributeModifier(object)) return;
  const isItem =
    ITEM_FIELDS.has(field) ||
    ['count', 'components', 'Slot'].some((name) => object[name] !== undefined) ||
    object.action === 'show_item';
  if (isItem) object.id = CHAIN.chain;
  else {
    report.warning(
      'The id "chain" may refer to the block or item that was renamed to `iron_chain`. Check it.',
    );
  }
}

/** The ids of attribute modifiers are chosen by the author. */
function isAttributeModifier(object: DataObject): boolean {
  return object.amount !== undefined;
}

/** Entries of block and item tags are plain ids. */
export function renameChainInTag(tag: DataValue): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  const rename = createIdMapper(CHAIN);
  tag.values = tag.values.map((entry) => {
    if (typeof entry === 'string') return rename(entry) ?? entry;
    if (isObject(entry) && typeof entry.id === 'string') entry.id = rename(entry.id) ?? entry.id;
    return entry;
  });
}
