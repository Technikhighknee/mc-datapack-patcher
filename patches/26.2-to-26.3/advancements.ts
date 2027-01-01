import {
  type Change,
  type DataValue,
  isObject,
  renameKey,
  type,
  withoutDefaultNamespace,
} from '#patch-api';
import { toSingleCondition } from './loot.ts';

const RENAMED_CONDITIONS: Record<string, [from: string, to: string]> = {
  bee_nest_destroyed: ['block', 'blocks'],
  enter_block: ['block', 'blocks'],
  slide_down_block: ['block', 'blocks'],
  player_generates_container_loot: ['loot_table', 'loot_tables'],
  recipe_crafted: ['recipe_id', 'recipes'],
  crafter_recipe_crafted: ['recipe_id', 'recipes'],
  recipe_unlocked: ['recipe', 'recipes'],
};

export const advancementChanges: Change[] = [
  {
    title: 'Advancements without a `parent` need a `background`, and others must not have one',
    at: type('Advancement'),
    update: (advancement, { report }) => {
      const { display, parent } = advancement;
      if (!isObject(display)) return;
      if (parent !== undefined) {
        delete display.background;
      } else if (display.background === undefined) {
        // No texture has this name, so the game shows the same pattern as without a background.
        display.background = 'minecraft:missingno';
        report.info(
          'This advancement has no `background`, which is an error now. It got one that looks the same as before, the pattern of missing textures. Choose a texture such as "minecraft:block/stone" if players can see this tab.',
        );
      }
    },
    mentions: ['display'],
  },
  {
    title: 'Advancement triggers accept a single predicate',
    at: [type('AdvancementEntityPredicate'), type('AdvancementLocationPredicate')],
    replace: convertContext,
    mentions: ['conditions'],
  },
  {
    title: 'Triggers accept several blocks, loot tables, recipes and potions',
    at: type('AdvancementCriterion'),
    update: ({ trigger, conditions }) => {
      if (typeof trigger !== 'string' || !isObject(conditions)) return;
      const id = withoutDefaultNamespace(trigger);
      const renamed = RENAMED_CONDITIONS[id];
      if (renamed) renameKey(conditions, ...renamed);
      if (id === 'brewed_potion' && conditions.potion !== undefined) {
        conditions.potion = { potions: conditions.potion };
      }
    },
    mentions: [...Object.keys(RENAMED_CONDITIONS), 'brewed_potion'],
  },
];

/** Triggers used to accept a list of conditions, or an entity predicate as a short form. */
function convertContext(context: DataValue): DataValue | undefined {
  if (Array.isArray(context)) {
    return context.length === 0 ? undefined : toSingleCondition(context);
  }
  if (!isObject(context)) return context;
  return { type: 'minecraft:entity_properties', entity: 'this', predicate: context };
}
