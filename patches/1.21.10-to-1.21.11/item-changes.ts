import {
  customOperation,
  type DataObject,
  isObject,
  isSameId,
  mapEmbeddedData,
  type Operation,
  parseStructuredArgument,
  renderStructuredArgument,
  updateCommandData,
  updateCommands,
  updateObjects,
} from '#patch-api';

/** The animation named `spear` belonged to the trident. The new spears took over the name. */
export const renameSpearAnimation: Operation[] = [
  updateObjects({
    title: 'Rename the animation `spear` of the `consumable` component to `trident`',
    in: undefined,
    update: renameAnimationInComponents,
  }),
  updateCommandData({
    title: 'Rename the animation `spear` to `trident` in item data',
    update: renameAnimationInComponents,
  }),
  updateCommands({
    title: 'Rename the animation `spear` to `trident` in item arguments',
    update: (command) => {
      command.args = command.args.map((argument, index) =>
        index < command.freeTextStart && argument.includes('consumable')
          ? renameAnimationInArgument(argument)
          : argument,
      );
    },
  }),
];

function renameAnimationInComponents(components: DataObject): void {
  renameAnimation(components.consumable);
  renameAnimation(components['minecraft:consumable']);
}

function renameAnimation(consumable: unknown): void {
  if (isObject(consumable) && consumable.animation === 'spear') consumable.animation = 'trident';
}

function renameAnimationInArgument(argument: string): string {
  const structured = parseStructuredArgument(argument);
  if (!structured.brackets) return argument;
  for (const entry of structured.brackets) {
    if (!isSameId(entry.key.trim(), 'consumable')) continue;
    entry.value = mapEmbeddedData(entry.value, (value) => {
      renameAnimation(value);
      return value;
    });
  }
  return renderStructuredArgument(structured);
}

/** Text components show sprites with `{sprite: "item/apple"}`. The default atlas is `blocks`. */
export const moveItemSprites: Operation[] = [
  updateObjects({
    title: 'Use the new atlas `items` for item sprites in text components',
    in: undefined,
    update: moveItemSprite,
  }),
  updateCommandData({
    title: 'Use the new atlas `items` for item sprites in commands',
    update: moveItemSprite,
  }),
];

function moveItemSprite(component: DataObject): void {
  const { sprite, atlas } = component;
  if (typeof sprite !== 'string' || !/^(?:[a-z0-9_.-]+:)?item\//.test(sprite)) return;
  if (atlas === undefined || isSameId(atlas, 'blocks')) component.atlas = 'minecraft:items';
}

const SWORD_TAG = /^(#(?:minecraft:)?enchantable\/)sword$/;

/**
 * Vanilla enchantments for swords now use `enchantable/melee_weapon`, except for Sweeping Edge.
 * Items that a datapack adds to the old tag therefore have to be in both new tags.
 */
export const renameSwordTag: Operation[] = [
  customOperation(
    'Move the item tag `enchantable/sword` to `enchantable/sweeping` and `enchantable/melee_weapon`',
    (context) => {
      for (const file of context.resources('tags/item')) {
        if (file.id !== 'minecraft:enchantable/sword') continue;
        const tag = context.readJson(file.path);
        if (!isObject(tag) || !Array.isArray(tag.values)) continue;
        if (tag.replace === true) {
          context
            .reportAt(file.path)
            .warning(
              'The item tag `enchantable/sword` is now called `enchantable/sweeping`. Most enchantments for swords use `enchantable/melee_weapon` instead, which also contains spears. Both tags are now replaced with your list, so check that spears are not missing.',
            );
        }
        const meleeWeapons = file.path.replace(/sword\.json$/, 'melee_weapon.json');
        if (!context.exists(meleeWeapons)) context.writeJson(meleeWeapons, tag);
        context.move(file.path, file.path.replace(/sword\.json$/, 'sweeping.json'));
      }
    },
  ),
  updateObjects({
    title: 'Rename references to the item tag `enchantable/sword`',
    in: undefined,
    update: (object) => {
      for (const [key, value] of Object.entries(object)) {
        if (typeof value === 'string') object[key] = value.replace(SWORD_TAG, '$1sweeping');
        else if (Array.isArray(value)) {
          object[key] = value.map((item) =>
            typeof item === 'string' ? item.replace(SWORD_TAG, '$1sweeping') : item,
          );
        }
      }
    },
  }),
  updateCommands({
    title: 'Rename the item tag `enchantable/sword` in commands',
    update: (command) => {
      command.args = command.args.map((argument, index) =>
        index < command.freeTextStart
          ? argument.replace(/#((?:minecraft:)?enchantable\/)sword(?![a-z0-9_./-])/g, '#$1sweeping')
          : argument,
      );
    },
  }),
];

/** `worldborder add|set <distance> [<time>]` and `worldborder warning time <time>` */
export const convertWorldBorderTimes = updateCommands({
  title: 'Add the unit for seconds to the times of `/worldborder`, which are ticks by default now',
  commands: 'worldborder',
  update: ({ args }) => {
    const [action, option, time] = args;
    const hasTime =
      action === 'add' || action === 'set' || (action === 'warning' && option === 'time');
    if (hasTime && time !== undefined && time !== '0' && /^\d+$|\$\(/.test(time))
      args[2] = `${time}s`;
  },
});

/** `filtered` runs `on_pass` instead of `modifier`, in files and in `/item modify`. */
export const renameFilteredModifier: Operation[] = [
  updateObjects({
    title: 'Rename the field `modifier` of the loot function `filtered` to `on_pass`',
    in: ['loot_table', 'item_modifier'],
    update: renameModifier,
  }),
  updateCommandData({
    title: 'Rename the field `modifier` of `filtered` in inline item modifiers and loot tables',
    commands: ['item', 'loot'],
    update: renameModifier,
  }),
];

function renameModifier(lootFunction: DataObject): void {
  if (!isSameId(lootFunction.function, 'filtered') || 'on_pass' in lootFunction) return;
  if (lootFunction.modifier === undefined) return;
  lootFunction.on_pass = lootFunction.modifier;
  delete lootFunction.modifier;
}
