import {
  argument,
  type Change,
  components,
  type DataObject,
  type DataValue,
  isObject,
  isTrue,
  renameKey,
  type,
  type Usage,
} from '#patch-api';

/** Slots of villagers, which are listed because changes only look at text that mentions them. */
const VILLAGER_SLOTS = ['villager'];
const VILLAGER_SLOT = /^villager\.(?=\d+$|\*$)/;

function renameSlot(slot: string): string {
  return slot.replace(VILLAGER_SLOT, 'mob.inventory.');
}

export const slotChanges: Change[] = [
  {
    title: 'The slots `villager.*` are called `mob.inventory.*` in commands',
    at: [argument('item_slot'), argument('item_slots')],
    rewrite: renameSlot,
    mentions: VILLAGER_SLOTS,
  },
  {
    title: 'The slots `villager.*` are called `mob.inventory.*` in predicates',
    at: type('EntitySlotsPredicate'),
    update: (slots) => {
      for (const slot of Object.keys(slots)) {
        if (renameSlot(slot) !== slot) renameKey(slots, slot, renameSlot(slot));
      }
    },
    mentions: VILLAGER_SLOTS,
  },
  {
    title: 'The slots `villager.*` are called `mob.inventory.*` in slot sources',
    at: type('RangeSlotSource'),
    update: (source) => {
      if (typeof source.slots === 'string') source.slots = renameSlot(source.slots);
    },
    mentions: VILLAGER_SLOTS,
  },
];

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

export const requireFoodForPiercing: Change = {
  title: 'Effects of `post_piercing_attack` state the food level that the game used to require',
  at: type('Enchantment'),
  update: ({ effects }) => {
    if (!isObject(effects)) return;
    for (const key of ['post_piercing_attack', 'minecraft:post_piercing_attack']) {
      const entries = effects[key];
      if (Array.isArray(entries)) effects[key] = entries.map(requireFood);
    }
  },
  mentions: ['post_piercing_attack'],
};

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

export const textChanges: Change = {
  title: 'Text components show data with quotation marks and colors, unless they say otherwise',
  at: type('TextObject'),
  update: convertTextComponent,
  mentions: ['selector', 'nbt'],
};

function convertTextComponent(component: DataObject, usage: Usage): void {
  const { selector, nbt, entity, block, storage, interpret } = component;
  if (typeof selector === 'string') component.selector = selector.replace(TRAILING_DATA, '$1');
  const isData = typeof nbt === 'string' && [entity, block, storage].some(isText);
  if (!isData) return;
  if (isText(entity)) component.entity = entity.replace(TRAILING_DATA, '$1');
  if (usage.isPattern || (interpret !== undefined && isTrue(interpret))) return;
  // Measured: this shows text, and other values respectively, exactly as before.
  const kind = usage.kindOfShownData?.(component);
  if (kind === 'text') {
    component.interpret = true;
    return;
  }
  delete component.interpret;
  component.plain = true;
  if (kind === undefined) {
    usage.report.warning(
      `If \`${nbt}\` is text, it is now shown with quotation marks. In this case, replace \`plain\` with \`interpret\`. Nothing in the datapack tells what it contains.`,
    );
  }
}

function isText(value: DataValue | undefined): value is string {
  return typeof value === 'string';
}

const LOOM_MESSAGE =
  'The loom now only accepts banner patterns in the item tag `loom_patterns`. Add the item with the component `provides_banner_patterns` to this tag if it is not a vanilla banner pattern.';

export const loomChange: Change = {
  title: 'The loom only accepts banner patterns in the item tag `loom_patterns`',
  at: components(),
  updateComponents: (components, { report, isPattern }) => {
    if (!isPattern && components.has('provides_banner_patterns')) report.warning(LOOM_MESSAGE);
  },
  mentions: ['provides_banner_patterns'],
};

const FALL_DAMAGE = 'ignore_fall_damage_from_current_explosion';
const FALL_DAMAGE_REMOVED = `The player field \`${FALL_DAMAGE}\` was removed. Remove it from this command.`;

export const fallDamageChange: Change = {
  title: `The player field \`${FALL_DAMAGE}\` was removed`,
  at: type('Player'),
  update: (player, { report }) => {
    if (FALL_DAMAGE in player) report.unsupported(FALL_DAMAGE_REMOVED);
  },
  replaced: { [FALL_DAMAGE]: FALL_DAMAGE_REMOVED },
  mentions: [FALL_DAMAGE],
};
