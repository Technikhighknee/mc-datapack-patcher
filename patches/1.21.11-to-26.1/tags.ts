import {
  type Change,
  customOperation,
  type Operation,
  reference,
  reportRemovedTags,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';

const RENAMED_BLOCK_TAGS: Record<string, string> = {
  bamboo_plantable_on: 'supports_bamboo',
  big_dripleaf_placeable: 'supports_big_dripleaf',
  dry_vegetation_may_place_on: 'supports_dry_vegetation',
  mushroom_grow_block: 'overrides_mushroom_light_requirement',
  small_dripleaf_placeable: 'supports_small_dripleaf',
  snow_layer_can_survive_on: 'support_override_snow_layer',
  snow_layer_cannot_survive_on: 'cannot_support_snow_layer',
};

export const tagChanges: Change[] = [
  {
    title: 'Block tags are named after the plants that they support',
    at: reference('tags/block'),
    rename: RENAMED_BLOCK_TAGS,
  },
  {
    title: 'The block tag `dirt` no longer contains grass blocks, podzol, mycelium, moss and mud',
    at: reference('tags/block'),
    narrowed: { dirt: ['#minecraft:substrate_overworld'] },
  },
  {
    title: 'The item tag `dirt` no longer contains grass blocks, podzol, mycelium, moss and mud',
    at: reference('tags/item'),
    narrowed: {
      dirt: [
        '#minecraft:dirt',
        '#minecraft:mud',
        '#minecraft:moss_blocks',
        '#minecraft:grass_blocks',
      ],
    },
  },
  {
    title: 'The item tag `dyeable` was removed',
    at: reference('tags/item'),
    define: {
      dyeable: [
        'leather_helmet',
        'leather_chestplate',
        'leather_leggings',
        'leather_boots',
        'leather_horse_armor',
        'wolf_armor',
      ],
    },
  },
];

const REMOVED_ENCHANTMENT_TAGS = [
  'desert',
  'jungle',
  'plains',
  'savanna',
  'snow',
  'swamp',
  'taiga',
].map((biome) => `trades/${biome}_special`);

export const reportTagsWithoutReplacement: Operation[] = [
  reportRemovedTags({ registry: 'tags/enchantment', tags: REMOVED_ENCHANTMENT_TAGS }),
  customOperation('Report definitions of vanilla tags that the game no longer uses', (context) => {
    for (const file of context.resources('tags/item')) {
      if (file.id !== 'minecraft:dyeable') continue;
      context
        .reportAt(file.path)
        .unsupported(
          'The game no longer uses the item tag `dyeable`. Create one recipe of the type `crafting_dye` for each of these items, and add them to the item tag `cauldron_can_remove_dye`.',
        );
    }
    for (const file of context.resources('tags/enchantment')) {
      if (!REMOVED_ENCHANTMENT_TAGS.some((tag) => withNamespace(tag) === file.id)) continue;
      context
        .reportAt(file.path)
        .unsupported(
          `The game no longer uses the enchantment tag \`${withoutDefaultNamespace(file.id)}\`. Change the villager trades that offer these enchantments instead.`,
        );
    }
  }),
];
