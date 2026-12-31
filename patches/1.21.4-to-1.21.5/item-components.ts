import {
  asNumber,
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  parseStructuredArgument,
  type Reporter,
  renderStructuredArgument,
  replaceProperties,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { asBoolean, mapDataText, type Place, visitGameObjects } from './game-data.ts';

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
].map(withNamespace);

/** Items with such a component by default, which commands usually do not mention. */
const DEFAULT_TOOLTIPS: Record<string, string> = {
  potion: 'minecraft:potion_contents',
  splash_potion: 'minecraft:potion_contents',
  lingering_potion: 'minecraft:potion_contents',
  tipped_arrow: 'minecraft:potion_contents',
  firework_rocket: 'minecraft:fireworks',
};

/** Components that used to wrap their content in an object next to `show_in_tooltip`. */
const INLINED_PROPERTIES: Record<string, string> = {
  'minecraft:attribute_modifiers': 'modifiers',
  'minecraft:can_break': 'predicates',
  'minecraft:can_place_on': 'predicates',
  'minecraft:dyed_color': 'rgb',
  'minecraft:enchantments': 'levels',
  'minecraft:jukebox_playable': 'song',
  'minecraft:stored_enchantments': 'levels',
};
const COMPONENTS_WITH_TOOLTIP_FLAG = new Set([
  ...Object.keys(INLINED_PROPERTIES),
  'minecraft:trim',
  'minecraft:unbreakable',
]);

/** What holds the components, which decides how tooltips are converted. */
type Holder =
  /** An item, whose id may be unknown. */
  | { type: 'item'; id?: string }
  /** A loot function, which is applied to an item with unknown components. */
  | { type: 'modifier' }
  /** A test for items. Whether tooltips are hidden is not tested. */
  | { type: 'predicate' };

/** Collects changes that affect other components than the converted one. */
class Conversion {
  readonly added: [id: string, value: DataValue][] = [];
  readonly hidden = new Set<string>();
  hidesTooltip = false;
  hidesAdditionalTooltip = false;
  readonly report: Reporter;

  constructor(report: Reporter) {
    this.report = report;
  }

  /** The components to add, given the ids of all components that remain. */
  finish(holder: Holder, remaining: string[]): [id: string, value: DataValue][] {
    if (this.hidesAdditionalTooltip) {
      const defaultTooltip =
        holder.type === 'item' && DEFAULT_TOOLTIPS[withoutDefaultNamespace(holder.id ?? '')];
      const present = [...remaining, ...this.added.map(([id]) => id), defaultTooltip];
      for (const id of ADDITIONAL_TOOLTIPS) {
        if (holder.type === 'modifier' || present.includes(id)) this.hidden.add(id);
      }
    }
    if (holder.type === 'predicate' || (!this.hidesTooltip && this.hidden.size === 0)) {
      return this.added;
    }
    const display: DataObject = {};
    if (this.hidesTooltip) display.hide_tooltip = true;
    if (this.hidden.size > 0) display.hidden_components = [...this.hidden];
    return [...this.added, ['minecraft:tooltip_display', display]];
  }
}

/** Converts components in JSON files, item data and paths of `/data modify`. */
export function convertItemComponents(value: DataValue, place: Place, report: Reporter): DataValue {
  let result: DataValue = visitGameObjects(value, false, (object) => {
    if (isSameId(object.function, 'copy_components')) renameCopiedComponents(object);
    if (isObject(object.components))
      convertComponents(object.components, holderOf(object, place), report);
  });
  const { path, component } = place;
  if (path !== undefined && component !== undefined) {
    const conversion = new Conversion(report);
    result = convertComponent(component, result, conversion) ?? result;
    if (conversion.added.length > 0 || conversion.hidden.size > 0) {
      report.warning(
        'Hidden tooltips and variants of items are separate components now. Set `tooltip_display` or the variant component of the item as well.',
      );
    }
  } else if (path !== undefined && /(?:^|\.)components$/.test(path) && isObject(result)) {
    convertComponents(result, { type: 'item' }, report);
  }
  return result;
}

/** Loot functions name the components that they copy from a block. */
function renameCopiedComponents(copy: DataObject): void {
  for (const property of ['include', 'exclude']) {
    const ids = copy[property];
    if (!Array.isArray(ids)) continue;
    const isRemoved = (id: DataValue) => typeof id === 'string' && isRemovedComponent(id);
    if (!ids.some(isRemoved)) continue;
    copy[property] = [...ids.filter((id) => !isRemoved(id)), 'minecraft:tooltip_display'];
  }
}

function holderOf(object: DataObject, place: Place): Holder {
  if (object.function !== undefined) return { type: 'modifier' };
  if (typeof object.id === 'string') return { type: 'item', id: object.id };
  const isPredicate = place.isFile || 'items' in object || 'predicates' in object;
  return { type: isPredicate ? 'predicate' : 'item' };
}

function convertComponents(components: DataObject, holder: Holder, report: Reporter): void {
  const conversion = new Conversion(report);
  const entries = Object.entries(components).flatMap(([key, value]): [string, DataValue][] => {
    if (value === undefined || isRemovedComponent(key.replace(/^!/, ''))) {
      if (value !== undefined && !key.startsWith('!')) {
        convertRemovedComponent(key, holder, conversion);
      }
      return [];
    }
    if (key.startsWith('!')) return [[key, value]];
    const converted = convertComponent(withNamespace(key), value, conversion);
    return converted === undefined ? [] : [[key, converted]];
  });
  const remaining = entries.map(([key]) => withNamespace(key));
  replaceProperties(components, [...entries, ...conversion.finish(holder, remaining)]);
}

/** Converts items in command syntax: `stick[unbreakable={show_in_tooltip:false}]`. */
export function convertItemArguments(command: Command, { report }: { report: Reporter }): void {
  const isPredicate = /^(?:minecraft:)?(?:clear|execute)$/.test(command.name);
  command.args = command.args.map((argument, index) => {
    if (index >= command.freeTextStart || argument.startsWith('@')) return argument;
    const structured = parseStructuredArgument(argument);
    if (!structured.brackets || structured.data !== '') return argument;
    const conversion = new Conversion(report);
    const holder: Holder = isPredicate
      ? { type: 'predicate' }
      : { type: 'item', id: structured.head };
    const brackets = structured.brackets.filter((entry) => {
      const key = entry.key.trim();
      const id = key.replace(/^!/, '');
      if (isRemovedComponent(id)) {
        if (!key.startsWith('!')) convertRemovedComponent(id, holder, conversion);
        // A test for a removed component stays, so that the reported command is not changed.
        return isPredicate;
      }
      if (entry.operator.trim() !== '=') return true;
      let isKept = true;
      entry.value = mapDataText(entry.value, (value) => {
        const converted = convertComponent(withNamespace(id), value, conversion);
        isKept = converted !== undefined;
        return converted ?? {};
      });
      return isKept;
    });
    const remaining = brackets.map((entry) => withNamespace(entry.key.trim()));
    const hasNamespaces = structured.brackets.some((entry) => /^\s*!?minecraft:/.test(entry.key));
    const added = conversion.finish(holder, remaining).map(([key, value]) => ({
      separator: ',',
      key: hasNamespaces ? key : withoutDefaultNamespace(key),
      operator: '=',
      value: toSnbt(value),
    }));
    structured.brackets = [...brackets, ...added].map((entry, position) =>
      position === 0
        ? { ...entry, separator: '' }
        : { ...entry, separator: entry.separator || ',' },
    );
    return renderStructuredArgument(structured);
  });
}

function toSnbt(value: DataValue): string {
  // The property without quotes marks the text as SNBT instead of JSON.
  return mapDataText('{replaced:1}', () => value);
}

function isRemovedComponent(id: string): boolean {
  return isSameId(id, 'hide_tooltip') || isSameId(id, 'hide_additional_tooltip');
}

function convertRemovedComponent(id: string, holder: Holder, conversion: Conversion): void {
  if (holder.type === 'predicate') {
    conversion.report.unsupported(
      `The component \`${withoutDefaultNamespace(id)}\` was removed, so items cannot be tested for it. Test for \`tooltip_display\` or another component instead.`,
    );
  } else if (isSameId(id, 'hide_tooltip')) conversion.hidesTooltip = true;
  else conversion.hidesAdditionalTooltip = true;
}

/** Returns the new value of a component, or `undefined` if nothing of it remains. */
function convertComponent(
  id: string,
  value: DataValue,
  conversion: Conversion,
): DataValue | undefined {
  if (!isObject(value)) return value;
  if (isEntityDataComponent(id)) return convertVariant(id, value, conversion);
  if (!COMPONENTS_WITH_TOOLTIP_FLAG.has(id)) return value;

  if (value.show_in_tooltip !== undefined) {
    const isShown = asBoolean(value.show_in_tooltip);
    if (isShown === undefined) {
      conversion.report.unsupported(
        `\`show_in_tooltip\` of the component \`${withoutDefaultNamespace(id)}\` was removed. Hide the component with \`tooltip_display={hidden_components:["${id}"]}\`.`,
      );
      return value;
    }
    if (!isShown) conversion.hidden.add(id);
    delete value.show_in_tooltip;
  }
  const property = INLINED_PROPERTIES[id];
  const content = property === undefined ? undefined : value[property];
  if (content === undefined) return value;
  // Single predicates are always stored without a list, which matters when data is compared.
  const isSinglePredicate =
    property === 'predicates' && Array.isArray(content) && content.length === 1;
  return isSinglePredicate ? content[0] : content;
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

function isEntityDataComponent(id: string): boolean {
  return isSameId(id, 'entity_data') || isSameId(id, 'bucket_entity_data');
}

/** Paintings and buckets only show and use variants that are set with a component of their own. */
function convertVariant(
  id: string,
  data: DataObject,
  conversion: Conversion,
): DataValue | undefined {
  const isPainting = isSameId(data.id, 'painting');
  if (id === 'minecraft:entity_data') {
    if (!isPainting || typeof data.variant !== 'string') return data;
    conversion.added.push(['minecraft:painting/variant', data.variant]);
    delete data.variant;
    return Object.keys(data).length > 1 ? data : undefined;
  }
  const fish = asNumber(data.BucketVariantTag);
  const axolotl = asNumber(data.Variant);
  if (fish !== undefined) {
    const pattern = FISH_PATTERNS[fish & 0xff]?.[(fish >> 8) & 0xff] ?? 'kob';
    const colorAt = (bit: number) => DYE_COLORS[(fish >> bit) & 0xff] ?? 'white';
    conversion.added.push(
      ['minecraft:tropical_fish/pattern', pattern],
      ['minecraft:tropical_fish/base_color', colorAt(16)],
      ['minecraft:tropical_fish/pattern_color', colorAt(24)],
    );
    delete data.BucketVariantTag;
  }
  if (axolotl !== undefined) {
    conversion.added.push(['minecraft:axolotl/variant', AXOLOTL_VARIANTS[axolotl] ?? 'lucy']);
    delete data.Variant;
  }
  if (typeof data.type === 'string') {
    conversion.added.push(['minecraft:salmon/size', data.type]);
    delete data.type;
  }
  return Object.keys(data).length > 0 ? data : undefined;
}
