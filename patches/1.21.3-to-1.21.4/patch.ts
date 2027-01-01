import {
  applyChanges,
  components,
  definePatch,
  isObject,
  reference,
  reportRemovedFeatureFlag,
  type,
} from '#patch-api';
import { convertComparedName } from './names.ts';
import { REMOVED_BLOCK_TAGS, REMOVED_ITEM_TAGS } from './removed-tags.ts';

const TRAIL_DURATION = 30;

export default definePatch({
  summary:
    'Expands custom model data into lists, renames equipment and furnace fields, and converts biome music to weighted lists.',
  packFormat: { from: 57, to: 61 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.4 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/b76dfc19f9459de737111b9f6306d4970a4dbef170ccffdc7eef81c6dd62e4b0.json',
    },
    {
      title: 'Technical changelog of the 1.21.4 snapshots (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.21.4',
    },
  ],
  limitations: [
    'The `trail` particle used to have a random duration of 10 to 49 ticks. It now always takes 30 ticks.',
    'Resource packs are not migrated. Items with custom model data need the new item model definitions in the accompanying resource pack.',
    'Block entity data on items is now ignored if its `id` does not match the block. This is not checked.',
  ],
  operations: [
    applyChanges([
      {
        title: 'The component `custom_model_data` has lists instead of a number',
        at: components(),
        values: {
          custom_model_data: {
            convert: (value) => (isObject(value) ? value : { floats: [value] }),
            path: 'floats[0]',
          },
        },
      },
      {
        title: 'The loot function `set_custom_model_data` changes these lists',
        at: type('SetCustomModelData'),
        update: (lootFunction) => {
          const { value } = lootFunction;
          if (value === undefined) return;
          delete lootFunction.value;
          lootFunction.floats = { values: [value], mode: 'replace_all' };
        },
        mentions: ['set_custom_model_data'],
      },
      {
        title: 'The component `equippable` has an `asset_id` instead of a `model`',
        at: type('Equippable'),
        rename: { model: 'asset_id' },
      },
      {
        title: 'Trim materials have no `item_model_index`, which only affected rendering',
        at: type('TrimMaterial'),
        values: { item_model_index: { convert: () => undefined } },
        rename: { override_armor_materials: 'override_armor_assets' },
      },
      {
        title: 'The music of biomes is a weighted list',
        at: type('BiomeEffects'),
        values: {
          music: { convert: (music) => (isObject(music) ? [{ data: music, weight: 1 }] : music) },
        },
      },
      {
        title: 'The properties of names are compared in a new order',
        at: [type('EntityBase'), type('Nameable')],
        values: { CustomName: { convert: convertComparedName } },
      },
      {
        title: 'Furnaces have new names for their times',
        at: type('Furnace'),
        rename: {
          CookTime: 'cooking_time_spent',
          CookTimeTotal: 'cooking_total_time',
          BurnTime: 'lit_time_remaining',
        },
      },
      {
        title: 'TNT minecarts store their time in `fuse` instead of `TNTFuse`',
        at: type('TntMinecart'),
        rename: { TNTFuse: 'fuse' },
      },
      {
        title: 'The particle `trail` has a `duration`',
        at: type('TrailParticle'),
        update: (particle) => {
          particle.duration ??= TRAIL_DURATION;
        },
        mentions: ['trail'],
      },
      {
        title: 'There is only one type of creakings',
        at: reference('entity_type'),
        rename: { creaking_transient: 'creaking' },
      },
      {
        title: 'The block tag `tall_flowers` was removed',
        at: reference('tags/block'),
        define: REMOVED_BLOCK_TAGS,
      },
      {
        title: 'The item tags `flowers`, `tall_flowers` and `trim_templates` were removed',
        at: reference('tags/item'),
        define: REMOVED_ITEM_TAGS,
      },
    ]),
    reportRemovedFeatureFlag('winter_drop'),
  ],
});
