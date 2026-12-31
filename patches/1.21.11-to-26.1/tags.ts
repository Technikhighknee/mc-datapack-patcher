import {
  type Command,
  customOperation,
  type DataObject,
  isObject,
  isSameId,
  moveResources,
  type Operation,
  reportRemovedTags,
  updateCommandData,
  updateCommands,
  updateJson,
  updateObjects,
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

const RENAMED_BLOCK_TAG = new RegExp(
  `#(minecraft:)?(${Object.keys(RENAMED_BLOCK_TAGS).join('|')})(?![a-z0-9_./-])`,
  'g',
);

function renameBlockTags(text: string): string {
  return text.replace(
    RENAMED_BLOCK_TAG,
    (_, namespace = '', name) => `#${namespace}${RENAMED_BLOCK_TAGS[name]}`,
  );
}

export const renameBlockTagReferences: Operation[] = [
  moveResources(
    'tags/block',
    Object.fromEntries(
      Object.entries(RENAMED_BLOCK_TAGS).map(([from, to]) => [
        withNamespace(from),
        withNamespace(to),
      ]),
    ),
  ),
  updateObjects({
    title: 'Rename vanilla block tags in JSON files',
    in: undefined,
    update: (object) => {
      renameTagProperty(object);
      mapStrings(object, renameBlockTags);
    },
  }),
  updateCommandData({
    title: 'Rename vanilla block tags in predicates that are written in commands',
    update: renameTagProperty,
  }),
  updateCommands({
    title: 'Rename vanilla block tags in commands',
    update: (command) => mapArguments(command, renameBlockTags),
  }),
];

/** These predicates name a block tag without `#`. */
function renameTagProperty(predicate: DataObject): void {
  const { type, predicate_type, tag } = predicate;
  const isBlockTag = isSameId(type, 'matching_block_tag') || isSameId(predicate_type, 'tag_match');
  if (!isBlockTag || typeof tag !== 'string') return;
  const name = withoutDefaultNamespace(tag);
  if (name === 'dirt') predicate.tag = OLD_DIRT_BLOCKS.slice(1);
  else if (RENAMED_BLOCK_TAGS[name]) predicate.tag = `minecraft:${RENAMED_BLOCK_TAGS[name]}`;
}

/** `#dirt` only contains dirt, coarse dirt and rooted dirt now. */
const DIRT = /^#(?:minecraft:)?dirt$/;
const OLD_DIRT_BLOCKS = '#minecraft:substrate_overworld';
const OLD_DIRT_ITEM_TAGS = [
  '#minecraft:dirt',
  '#minecraft:mud',
  '#minecraft:moss_blocks',
  '#minecraft:grass_blocks',
];
const OLD_DIRT_ITEMS = [
  'minecraft:dirt',
  'minecraft:grass_block',
  'minecraft:podzol',
  'minecraft:coarse_dirt',
  'minecraft:mycelium',
  'minecraft:rooted_dirt',
  'minecraft:moss_block',
  'minecraft:pale_moss_block',
  'minecraft:mud',
  'minecraft:muddy_mangrove_roots',
];

const DIRT_ARGUMENT = /^#(?:minecraft:)?dirt(?=$|[[{])/;
const DIRT_ITEM_MESSAGE =
  'The item tag `#dirt` no longer contains grass blocks, podzol, mycelium, moss blocks and mud. Create your own item tag with all items that this command should find.';

/** All other properties that can hold a tag named `dirt` refer to blocks. */
const ITEM_PROPERTIES = ['items', 'supported_items', 'primary_items'];

export const keepBlocksOfDirtTag: Operation[] = [
  updateJson({
    title: 'Keep all previous blocks and items in tags that contain `#dirt`',
    in: ['tags/block', 'tags/item'],
    update: (tag, { file }) => {
      if (!isObject(tag) || !Array.isArray(tag.values) || file.id === 'minecraft:dirt') return tag;
      const isBlockTag = file.registry === 'tags/block';
      tag.values = tag.values.flatMap((value) => {
        if (typeof value !== 'string' || !DIRT.test(value)) return [value];
        return isBlockTag ? [OLD_DIRT_BLOCKS] : OLD_DIRT_ITEM_TAGS;
      });
      return tag;
    },
  }),
  updateObjects({
    title: 'Keep the previous meaning of `#dirt` in JSON files',
    in: undefined,
    update: (object, { file }) => {
      if (!file.registry.startsWith('tags/')) replaceDirt(object, file.registry === 'recipe');
    },
  }),
  updateCommandData({
    title: 'Keep the previous meaning of `#dirt` in data that is written in commands',
    update: (compound) => replaceDirt(compound, false),
  }),
  updateCommands({
    title: 'Keep the previous meaning of `#dirt` in block arguments and report item arguments',
    update: ({ name, args, freeTextStart }, { report }) => {
      args.forEach((argument, index) => {
        if (index >= freeTextStart || !DIRT_ARGUMENT.test(argument)) return;
        const isItem =
          name === 'clear' || args[index - 4] === 'items' || args[index - 6] === 'items';
        if (isItem) report.unsupported(DIRT_ITEM_MESSAGE);
        else args[index] = argument.replace(DIRT_ARGUMENT, OLD_DIRT_BLOCKS);
      });
    },
  }),
];

function replaceDirt(object: DataObject, isRecipe: boolean): void {
  for (const [key, value] of Object.entries(object)) {
    const replacement = isRecipe || ITEM_PROPERTIES.includes(key) ? OLD_DIRT_ITEMS : undefined;
    if (typeof value === 'string' && DIRT.test(value)) {
      object[key] = replacement ? [...replacement] : OLD_DIRT_BLOCKS;
    } else if (isRecipe && Array.isArray(value)) {
      object[key] = value.map((ingredient) =>
        typeof ingredient === 'string' && DIRT.test(ingredient) ? [...OLD_DIRT_ITEMS] : ingredient,
      );
    }
  }
}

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
  reportRemovedTags({ registry: 'tags/item', tags: ['dyeable'] }),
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

function mapArguments(command: Command, transform: (argument: string) => string): void {
  command.args = command.args.map((argument, index) =>
    index < command.freeTextStart ? transform(argument) : argument,
  );
}

function mapStrings(object: DataObject, transform: (text: string) => string): void {
  for (const [key, value] of Object.entries(object)) {
    if (typeof value === 'string') object[key] = transform(value);
    else if (Array.isArray(value)) {
      object[key] = value.map((item) => (typeof item === 'string' ? transform(item) : item));
    }
  }
}
