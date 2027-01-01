import {
  type Change,
  customOperation,
  type DataObject,
  isObject,
  isSameId,
  reference,
  type,
  updateCommands,
} from '#patch-api';

export const ITEM_CHANGES: Change[] = [
  {
    title: 'The animation `spear` of the `consumable` component is called `trident`',
    at: type('Consumable'),
    mentions: ['animation'],
    // The animation belonged to the trident. The new spears took over the name.
    update: (consumable) => {
      if (consumable.animation === 'spear') consumable.animation = 'trident';
    },
  },
  {
    title: 'Text components find item sprites in the new atlas `items`',
    at: [type('SpriteText'), type('TextObject')],
    mentions: ['sprite'],
    update: moveItemSprite,
  },
  {
    title: 'The loot function `filtered` runs `on_pass` instead of `modifier`',
    at: type('Filtered'),
    rename: { modifier: 'on_pass' },
  },
  {
    title: 'The item tag `enchantable/sword` is called `enchantable/sweeping`',
    at: reference('tags/item'),
    rename: { 'enchantable/sword': 'enchantable/sweeping' },
  },
];

/** Text components show sprites with `{sprite: "item/apple"}`. The default atlas is `blocks`. */
function moveItemSprite(component: DataObject): void {
  const { sprite, atlas } = component;
  if (typeof sprite !== 'string' || !/^(?:[a-z0-9_.-]+:)?item\//.test(sprite)) return;
  if (atlas === undefined || isSameId(atlas, 'blocks')) component.atlas = 'minecraft:items';
}

/**
 * Vanilla enchantments for swords now use `enchantable/melee_weapon`, except for Sweeping Edge.
 * Items that a datapack adds to the old tag therefore have to be in both new tags.
 */
export const copySwordTag = customOperation(
  'Add the items of the tag `enchantable/sword` to `enchantable/melee_weapon`',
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
    }
  },
);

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
