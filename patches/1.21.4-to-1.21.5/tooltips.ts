import {
  asNumber,
  type Change,
  components,
  type DataObject,
  type DataValue,
  type ItemComponents,
  isObject,
  isSameId,
  isTrue,
  Literal,
  type,
  type Usage,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';

/** The components that `hide_additional_tooltip` covered, according to the patch notes. */
const ADDITIONAL_TOOLTIPS = [
  'banner_patterns',
  'bees',
  'block_entity_data',
  'block_state',
  'bundle_contents',
  'charged_projectiles',
  'container',
  'container_loot',
  'firework_explosion',
  'fireworks',
  'instrument',
  'map_id',
  'painting/variant',
  'pot_decorations',
  'potion_contents',
  'tropical_fish/pattern',
  'written_book_content',
];

/** Items with such a component by default, which commands usually do not mention. */
const DEFAULT_TOOLTIPS: Record<string, string> = {
  potion: 'potion_contents',
  splash_potion: 'potion_contents',
  lingering_potion: 'potion_contents',
  tipped_arrow: 'potion_contents',
  firework_rocket: 'fireworks',
};

/** Components that used to wrap their content in an object next to `show_in_tooltip`. */
const INLINED_PROPERTIES: Record<string, string> = {
  attribute_modifiers: 'modifiers',
  can_break: 'predicates',
  can_place_on: 'predicates',
  dyed_color: 'rgb',
  enchantments: 'levels',
  jukebox_playable: 'song',
  stored_enchantments: 'levels',
};
const WITH_TOOLTIP_FLAG = [...Object.keys(INLINED_PROPERTIES), 'trim', 'unbreakable'];
const REMOVED = ['hide_tooltip', 'hide_additional_tooltip'];

export const TOOLTIP_CHANGES: Change[] = [
  {
    title: 'The component `tooltip_display` replaces `show_in_tooltip` and the hidden tooltips',
    at: components(),
    updateComponents: moveTooltips,
    // One component contains all settings, which is enough to show everything again.
    values: {
      hide_additional_tooltip: {
        convert: () => ({ hidden_components: ADDITIONAL_TOOLTIPS.map(withNamespace) }),
      },
    },
    rename: { hide_additional_tooltip: 'tooltip_display' },
    paths: Object.fromEntries(
      WITH_TOOLTIP_FLAG.map((id) => [
        `"minecraft:${id}".show_in_tooltip`,
        {
          candidates: () => ['"minecraft:tooltip_display"'],
          advice: `\`show_in_tooltip\` of the component \`${id}\` was removed. Hide the component with \`tooltip_display={hidden_components:["minecraft:${id}"]}\`.`,
        },
      ]),
    ),
    mentions: ['show_in_tooltip', ...REMOVED],
  },
  {
    title: 'Components such as `enchantments` contain their values directly',
    at: components(),
    values: Object.fromEntries(
      WITH_TOOLTIP_FLAG.map((id) => [
        id,
        { convert: (value: DataValue) => inlineContent(id, value), isStructure: true },
      ]),
    ),
  },
  {
    title: 'Variants of paintings and of animals in buckets are components',
    at: components(),
    updateComponents: moveVariants,
    mentions: ['entity_data', 'bucket_entity_data'],
  },
  {
    title: 'Loot functions copy `tooltip_display` instead of the removed tooltip components',
    at: type('CopyComponents'),
    update: (copy) => {
      for (const property of ['include', 'exclude']) {
        const ids = copy[property];
        if (!Array.isArray(ids) || !ids.some(isRemoved)) continue;
        copy[property] = [...ids.filter((id) => !isRemoved(id)), 'minecraft:tooltip_display'];
      }
    },
    mentions: REMOVED,
  },
];

const isRemoved = (id: DataValue) => REMOVED.some((removed) => isSameId(id, removed));

function moveTooltips(components: ItemComponents, usage: Usage): void {
  const { report, isPattern } = usage;
  const holder = usage.parents.at(-1);
  const isItem = holder?.types.includes('ItemStack') ?? false;
  // Tests for components ask for an exact value, which whole items have in their data only.
  const isExactTest = holder?.types.includes('ItemPredicate') === true || (isPattern && !isItem);
  const hidden = new Set<string>();

  for (const id of WITH_TOOLTIP_FLAG) {
    const value = components.get(id);
    if (!isObject(value) || value.show_in_tooltip === undefined) continue;
    const isShown = value.show_in_tooltip;
    if (isShown instanceof Literal && isShown.text.startsWith('$(')) {
      report.unsupported(
        `\`show_in_tooltip\` of the component \`${id}\` was removed. Hide the component with \`tooltip_display={hidden_components:["minecraft:${id}"]}\`.`,
      );
      return;
    }
    if (!isTrue(isShown)) hidden.add(id);
    const { show_in_tooltip: _, ...rest } = value;
    components.set(id, rest);
  }

  const [hidesTooltip, hidesAdditional] = REMOVED.map((id) => components.has(id));
  if (isExactTest && (hidesTooltip || hidesAdditional)) {
    const name = hidesTooltip ? 'hide_tooltip' : 'hide_additional_tooltip';
    const hasOtherTests = components.toEntries().some(({ key }) => !isRemoved(key));
    if (!hasOtherTests) {
      report.unsupported(
        `The component \`${name}\` was removed, so items cannot be tested for it. Test for \`tooltip_display\` or another component instead.`,
      );
      return;
    }
    // The game does the same in its own advancement for the ominous banner.
    report.warning(
      `The component \`${name}\` was removed, so this only tests the other components of the item. Test for \`tooltip_display\` if the hidden tooltip matters.`,
    );
  }
  for (const id of REMOVED) {
    components.delete(id);
    components.delete(`!${id}`);
  }
  if (hidesAdditional) {
    const itemId = isItem && typeof holder?.value.id === 'string' ? holder.value.id : '';
    const byDefault = DEFAULT_TOOLTIPS[withoutDefaultNamespace(itemId)];
    for (const id of ADDITIONAL_TOOLTIPS) {
      // Loot functions and commands that only change a part do not tell the item.
      if (!itemId || components.has(id) || id === byDefault) hidden.add(id);
    }
  }
  if (isExactTest || (!hidesTooltip && hidden.size === 0)) return;
  if (usage.isExample && !isPattern && components.toEntries().length === 1) {
    report.warning(
      'Hidden tooltips are a separate component now. Set `tooltip_display` of the item as well.',
    );
  }
  const display: DataObject = {};
  if (hidesTooltip) display.hide_tooltip = true;
  if (hidden.size > 0) display.hidden_components = [...hidden].map(withNamespace);
  components.set('tooltip_display', display);
}

function inlineContent(id: string, value: DataValue): DataValue {
  const property = INLINED_PROPERTIES[id];
  if (property === undefined || !isObject(value) || value.show_in_tooltip !== undefined) {
    return value;
  }
  const content = value[property];
  if (content === undefined) return value;
  // Single predicates are always stored without a list, which matters when data is compared.
  const isSingle = property === 'predicates' && Array.isArray(content) && content.length === 1;
  return isSingle ? content[0]! : content;
}

const AXOLOTL_VARIANTS = ['lucy', 'wild', 'gold', 'cyan', 'blue'];
const DYE_COLORS =
  'white orange magenta light_blue yellow lime pink gray light_gray cyan purple blue brown green red black'.split(
    ' ',
  );
const FISH_PATTERNS = [
  ['kob', 'sunstreak', 'snooper', 'dasher', 'brinely', 'spotty'],
  ['flopper', 'stripey', 'glitter', 'blockfish', 'betty', 'clayfish'],
];

/** Paintings and buckets only show and use variants that are set with a component of their own. */
function moveVariants(components: ItemComponents): void {
  const entity = components.get('entity_data');
  if (isObject(entity) && isSameId(entity.id, 'painting') && entity.variant !== undefined) {
    const { variant, ...rest } = entity;
    components.set('painting/variant', variant);
    if (Object.keys(rest).length > 1) components.set('entity_data', rest);
    else components.delete('entity_data');
  }
  const bucket = components.get('bucket_entity_data');
  if (!isObject(bucket)) return;
  const { BucketVariantTag, Variant, type: size, ...rest } = bucket;
  const fish = asNumber(BucketVariantTag);
  if (fish !== undefined) {
    const colorAt = (bit: number) => DYE_COLORS[(fish >> bit) & 0xff] ?? 'white';
    components.set(
      'tropical_fish/pattern',
      FISH_PATTERNS[fish & 0xff]?.[(fish >> 8) & 0xff] ?? 'kob',
    );
    components.set('tropical_fish/base_color', colorAt(16));
    components.set('tropical_fish/pattern_color', colorAt(24));
  } else if (BucketVariantTag !== undefined) rest.BucketVariantTag = BucketVariantTag;
  const axolotl = asNumber(Variant);
  if (axolotl !== undefined) {
    components.set('axolotl/variant', AXOLOTL_VARIANTS[axolotl] ?? 'lucy');
  } else if (Variant !== undefined) rest.Variant = Variant;
  if (size !== undefined) components.set('salmon/size', size);
  if (Object.keys(rest).length > 0) components.set('bucket_entity_data', rest);
  else components.delete('bucket_entity_data');
}
