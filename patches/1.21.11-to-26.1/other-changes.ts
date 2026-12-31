import {
  type DataObject,
  type DataValue,
  isObject,
  type Operation,
  type Reporter,
  reportCommands,
  reportObjects,
  updateCommandData,
  updateCommands,
  updateObjects,
} from '#patch-api';

const VILLAGER_SLOT = /^villager\.(?=\d+$|\*$)/;

function renameSlot(slot: string): string {
  return slot.replace(VILLAGER_SLOT, 'mob.inventory.');
}

export const renameVillagerSlots: Operation[] = [
  updateCommands({
    title: 'Rename the slots `villager.*` to `mob.inventory.*` in commands',
    commands: ['item', 'loot', 'execute'],
    update: (command) => {
      command.args = command.args.map((argument, index) =>
        index < command.freeTextStart ? renameSlot(argument) : argument,
      );
    },
  }),
  updateObjects({
    title: 'Rename the slots `villager.*` to `mob.inventory.*` in predicates and loot tables',
    in: undefined,
    update: renameSlots,
  }),
  updateCommandData({
    title: 'Rename the slots `villager.*` in inline predicates and loot tables',
    update: renameSlots,
  }),
];

/** `slots` is a map from slots to item predicates, or the slot of a slot source. */
function renameSlots(object: DataObject): void {
  const { slots } = object;
  if (typeof slots === 'string') object.slots = renameSlot(slots);
  if (!isObject(slots)) return;
  object.slots = Object.fromEntries(
    Object.entries(slots).map(([slot, item]) => [renameSlot(slot), item]),
  );
}

const PLAYER = 'minecraft:player';

/** The game used to check this for all `post_piercing_attack` effects. */
const HAS_ENOUGH_FOOD: DataObject = {
  condition: 'minecraft:any_of',
  terms: [
    { condition: 'minecraft:inverted', term: playerCondition({}) },
    playerCondition({ gamemode: ['creative'] }),
    playerCondition({ food: { level: { min: 7 } } }),
  ],
};

function playerCondition(fields: DataObject): DataObject {
  return {
    condition: 'minecraft:entity_properties',
    entity: 'this',
    predicate: { type_specific: { type: PLAYER, ...fields } },
  };
}

export const requireFoodForPiercing = updateObjects({
  title: 'Add the food level that `post_piercing_attack` required to its requirements',
  in: 'enchantment',
  update: (effects) => {
    for (const key of ['post_piercing_attack', 'minecraft:post_piercing_attack']) {
      const entries = effects[key];
      if (Array.isArray(entries)) effects[key] = entries.map(requireFood);
    }
  },
});

function requireFood(entry: DataValue): DataValue {
  if (!isObject(entry)) return entry;
  const { requirements } = entry;
  if (requirements === undefined) return { ...entry, requirements: HAS_ENOUGH_FOOD };
  return {
    ...entry,
    requirements: {
      condition: 'minecraft:all_of',
      terms: [...(Array.isArray(requirements) ? requirements : [requirements]), HAS_ENOUGH_FOOD],
    },
  };
}

/** A selector or name, followed by text that the game used to ignore. */
const TRAILING_DATA = /^(@[a-z](?:\[.*\])?|[^@\s[]+)\s+\S.*$/;

export const migrateTextComponents: Operation[] = [
  updateObjects({
    title: 'Remove ignored text after selectors in text components, and report raw data',
    in: undefined,
    update: (component, { report }) => convertTextComponent(component, report),
  }),
  updateCommandData({
    title: 'Remove ignored text after selectors in commands, and report raw data',
    update: (component, { report }) => convertTextComponent(component, report),
  }),
];

function convertTextComponent(component: DataObject, report: Reporter): void {
  const { selector, nbt, entity, block, storage, interpret } = component;
  if (typeof selector === 'string') component.selector = selector.replace(TRAILING_DATA, '$1');
  const isData = typeof nbt === 'string' && [entity, block, storage].some(isText);
  if (!isData) return;
  if (isText(entity)) component.entity = entity.replace(TRAILING_DATA, '$1');
  // SNBT writes booleans as bytes.
  if (interpret === true || String(interpret).replace(/b$/, '') === '1') return;
  report.warning(
    `Text from \`${nbt}\` is now shown as formatted data: strings have quotation marks and colors. Add \`interpret: true\` if the value is always a string, or \`plain: true\` to only remove the colors.`,
  );
}

function isText(value: DataValue | undefined): value is string {
  return typeof value === 'string';
}

const LOOM_MESSAGE =
  'The loom now only accepts banner patterns in the item tag `loom_patterns`. Add the item with the component `provides_banner_patterns` to this tag if it is not a vanilla banner pattern.';

export const reportOtherChanges: Operation[] = [
  reportObjects({
    in: undefined,
    where: (object) =>
      'provides_banner_patterns' in object || 'minecraft:provides_banner_patterns' in object,
    message: LOOM_MESSAGE,
    severity: 'warning',
  }),
  reportCommands({
    pattern: /[[{,"]\s*(?:minecraft:)?provides_banner_patterns"?\s*[=:]/,
    message: LOOM_MESSAGE,
    severity: 'warning',
  }),
  reportCommands({
    pattern: /\bignore_fall_damage_from_current_explosion\b/,
    message:
      'The player field `ignore_fall_damage_from_current_explosion` was removed. Remove it from this command.',
  }),
];
