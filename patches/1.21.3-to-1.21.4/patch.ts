import {
  type DataValue,
  definePatch,
  type ItemComponents,
  isObject,
  isSameId,
  renameKey,
  renameProperty,
  reportCommands,
  reportObjects,
  reportRemovedFeatureFlag,
  reportRemovedTags,
  updateCommands,
  updateItemComponent,
  updateJson,
  updateObjects,
} from '#patch-api';
import { convertBlockCommand, convertSummonCommand } from './block-and-entity-data.ts';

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
      title: 'Java Edition 1.21.4 (Minecraft Wiki)',
      url: 'https://minecraft.wiki/w/Java_Edition_1.21.4',
    },
  ],
  limitations: [
    'Commands stored as text, for example in click events or command block data, are not migrated.',
    'Resource packs are not migrated. Items with custom model data need the new item model definitions in the accompanying resource pack.',
    'The `trail` particle requires a `duration`, which must be chosen manually and is reported.',
    'Data paths that access renamed furnace and TNT minecart fields are reported, not migrated.',
    'Block entity data on items is now ignored if its `id` does not match the block. This is not checked.',
  ],
  operations: [
    updateItemComponent({
      title: 'Convert the `custom_model_data` component from a number to lists',
      component: 'custom_model_data',
      update: convertCustomModelData,
    }),
    updateObjects({
      title: 'Convert the `set_custom_model_data` loot function to list operations',
      in: ['loot_table', 'item_modifier'],
      where: { function: 'minecraft:set_custom_model_data' },
      update: (lootFunction) => {
        const { value } = lootFunction;
        if (value === undefined) return;
        delete lootFunction.value;
        lootFunction.floats = { values: [value], mode: 'replace_all' };
      },
    }),
    updateItemComponent({
      title: 'Rename `model` to `asset_id` in the `equippable` component',
      component: 'equippable',
      update: (components) => {
        const equippable = components.get('equippable');
        if (isObject(equippable)) renameKey(equippable, 'model', 'asset_id');
      },
    }),

    updateJson({
      title: 'Remove `item_model_index` from trim materials, which only affected rendering',
      in: 'trim_material',
      update: (material) => {
        if (isObject(material)) delete material.item_model_index;
      },
    }),
    renameProperty({
      in: 'trim_material',
      from: 'override_armor_materials',
      to: 'override_armor_assets',
    }),
    updateJson({
      title: 'Convert biome music to a weighted list',
      in: 'worldgen/biome',
      update: convertBiomeMusic,
    }),

    updateCommands({
      title: 'Rename furnace fields in `/setblock` and `/fill`',
      commands: ['setblock', 'fill'],
      update: convertBlockCommand,
    }),
    updateCommands({
      title: 'Rename `TNTFuse` to `fuse` in `/summon`',
      commands: 'summon',
      update: convertSummonCommand,
    }),
    reportCommands({
      pattern: /\b(?:block|entity)\b.*\b(?:CookTime|CookTimeTotal|BurnTime|TNTFuse)\b/,
      message:
        'This command accesses a renamed field: `CookTime` is now `cooking_time_spent`, `CookTimeTotal` is `cooking_total_time`, `BurnTime` is `lit_time_remaining`, and `TNTFuse` is `fuse`.',
    }),

    reportCommands({
      pattern: /\btrail\{(?!.*\bduration\b)/,
      message: 'The `trail` particle now requires a `duration` in ticks.',
    }),
    reportObjects({
      in: undefined,
      where: (object) =>
        isSameId(object.type, 'trail') && 'target' in object && !('duration' in object),
      message: 'The `trail` particle now requires a `duration` in ticks.',
    }),
    reportCommands({
      pattern: /\bcreaking_transient\b/,
      message: 'The entity type `creaking_transient` was removed. Use `creaking`.',
    }),
    reportRemovedTags({ registry: 'tags/block', tags: ['tall_flowers'] }),
    reportRemovedTags({
      registry: 'tags/item',
      tags: ['flowers', 'trim_templates'],
      in: ['tags/item', 'recipe', 'advancement'],
      commandPattern: /\b(?:clear|items)\b/,
    }),
    reportRemovedFeatureFlag('winter_drop'),
  ],
});

/** `custom_model_data=5` becomes `custom_model_data={floats:[5]}`. */
function convertCustomModelData(components: ItemComponents): void {
  const value = components.get('custom_model_data');
  if (value === undefined || isObject(value)) return;
  components.set('custom_model_data', { floats: [value] });
}

function convertBiomeMusic(biome: DataValue): void {
  if (!isObject(biome) || !isObject(biome.effects)) return;
  const { music } = biome.effects;
  if (isObject(music)) biome.effects.music = [{ data: music, weight: 1 }];
}
