import {
  asIntegerList,
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  parseStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';
import { convertAttributeModifiers } from './attribute-modifiers.ts';
import { convertBlockEntityTag } from './block-entity-tag.ts';
import { type Conversion, reportOmittedDefault } from './conversion.ts';
import { convertCustomData } from './custom-data.ts';
import { convertEffects, convertPotionContents } from './effects.ts';
import { convertEntity, convertFilterText, convertGameData } from './game-data.ts';
import {
  currentEnchantmentId,
  entityOf,
  FIREWORK_SHAPES,
  fullId,
  isKnownEnchantment,
  MAP_DECORATIONS,
} from './identifiers.ts';
import { convertPosition } from './positions.ts';
import { isMacro, isTrue, toBoolean, toInteger, toPlainNumber } from './snbt.ts';
import { convertTextString, isValidText, storedItemText } from './text-components.ts';

const POTIONS = ['potion', 'splash_potion', 'lingering_potion', 'tipped_arrow'];
const MOB_BUCKETS = [
  'axolotl_bucket',
  'cod_bucket',
  'pufferfish_bucket',
  'salmon_bucket',
  'tadpole_bucket',
  'tropical_fish_bucket',
];
const MOB_BUCKET_KEYS = [
  'NoAI',
  'Silent',
  'NoGravity',
  'Glowing',
  'Invulnerable',
  'Health',
  'Age',
  'Variant',
  'HuntingCooldown',
  'BucketVariantTag',
];

/** Keys that only certain items used, but that are also likely names for custom data. */
export const ITEM_SPECIFIC_KEYS: Record<string, string> = {
  Items: 'bundle_contents',
  author: 'written_book_content',
  effects: 'suspicious_stew_effects',
  generation: 'written_book_content',
  instrument: 'instrument',
  map: 'map_id',
  pages: 'written_book_content',
  resolved: 'written_book_content',
  title: 'written_book_content',
};

/** The bits of `HideFlags`, by the component that has a tooltip setting instead. */
export const HIDE_FLAGS: Record<string, number> = {
  enchantments: 1,
  attribute_modifiers: 2,
  unbreakable: 4,
  can_break: 8,
  can_place_on: 16,
  stored_enchantments: 32,
  dyed_color: 64,
  trim: 128,
};
const HIDE_ADDITIONAL_TOOLTIP = 32;

/**
 * Converts the former `tag` of an item to components, following the world upgrade of the game.
 * Data that the game does not know becomes `custom_data`.
 *
 * Without an item, for example in `#logs{...}`, keys count as item properties if their name is
 * unmistakable.
 */
export function convertItemTag(
  tag: DataObject,
  itemId: string | undefined,
  conversion: Conversion,
): DataObject {
  const item = itemId && !itemId.includes('$(') ? withoutDefaultNamespace(itemId) : undefined;
  return new TagConverter(tag, item, conversion).convert();
}

class TagConverter {
  private readonly rest: DataObject;
  private readonly components: DataObject = {};
  private readonly item: string | undefined;
  private readonly conversion: Conversion;
  private hideFlags = 0;

  constructor(tag: DataObject, item: string | undefined, conversion: Conversion) {
    this.rest = { ...tag };
    this.item = item;
    this.conversion = conversion;
  }

  convert(): DataObject {
    this.readHideFlags();
    this.convertDisplay();
    this.convertNumbers();
    this.convertEnchantments('Enchantments', 'enchantments');
    if (this.mayBe('enchanted_book')) {
      this.convertEnchantments('StoredEnchantments', 'stored_enchantments');
    }
    this.convertAttributeModifiers();
    this.convertUnbreakable();
    this.convertAdventureRules('CanDestroy', 'can_break');
    this.convertAdventureRules('CanPlaceOn', 'can_place_on');
    this.convertTrim();
    this.convertPlacement();
    this.convertItemSpecificData();
    if (this.hideFlags & HIDE_ADDITIONAL_TOOLTIP) this.set('hide_additional_tooltip', {});
    this.reportAmbiguousKeys();
    if (Object.keys(this.rest).length > 0) {
      this.set('custom_data', convertCustomData(this.rest, this.conversion));
    }
    return this.components;
  }

  private take(key: string): DataValue | undefined {
    const value = this.rest[key];
    delete this.rest[key];
    return value;
  }

  /** Takes the value only if it has the type that the game expected. */
  private takeObject(key: string): DataObject | undefined {
    return isObject(this.rest[key]) ? (this.take(key) as DataObject) : undefined;
  }

  private takeList(key: string): DataValue[] | undefined {
    return Array.isArray(this.rest[key]) ? (this.take(key) as DataValue[]) : undefined;
  }

  private takeText(key: string): string | undefined {
    return typeof this.rest[key] === 'string' ? (this.take(key) as string) : undefined;
  }

  private set(component: string, value: DataValue): void {
    this.components[`minecraft:${component}`] = value;
  }

  /** Sets a component that replaced one of the `HideFlags`. */
  private setWithTooltip(component: string, value: DataObject): void {
    const isHidden = (this.hideFlags & HIDE_FLAGS[component]!) !== 0;
    this.set(component, isHidden ? { ...value, show_in_tooltip: false } : value);
  }

  private is(...items: string[]): boolean {
    return this.item !== undefined && items.includes(this.item);
  }

  private mayBe(...items: string[]): boolean {
    return this.item === undefined || items.includes(this.item);
  }

  private readHideFlags(): void {
    const flags = this.take('HideFlags');
    if (isMacro(flags)) {
      this.conversion.report.unsupported(
        '`HideFlags` was split into `show_in_tooltip` settings of the components, which a macro number cannot select.',
      );
    }
    this.hideFlags = asNumber(flags) ?? 0;
    if (this.conversion.isFilter && this.hideFlags !== 0) {
      this.conversion.report.warning(
        '`HideFlags` was split into `show_in_tooltip` settings, which are only checked for the components in this check.',
      );
    }
  }

  private convertNumbers(): void {
    const isDefault = (value: DataValue) => asNumber(value) === 0;
    for (const [key, component] of [
      ['Damage', 'damage'],
      ['RepairCost', 'repair_cost'],
    ] as const) {
      const value = this.take(key);
      if (value === undefined) continue;
      if (!isDefault(value)) this.set(component, toInteger(value));
      else if (this.conversion.isFilter) reportOmittedDefault(`\`${component}\``, this.conversion);
    }
    const model = this.take('CustomModelData');
    if (model !== undefined) this.set('custom_model_data', toInteger(model));
  }

  private convertUnbreakable(): void {
    const value = this.take('Unbreakable');
    if (value === undefined) return;
    if (isTrue(value)) this.setWithTooltip('unbreakable', {});
    else if (isMacro(value)) {
      this.conversion.report.unsupported(
        'The `unbreakable` component has no value that a macro could set. Use one command for unbreakable items and one for other items.',
      );
    } else if (this.conversion.isFilter) {
      reportOmittedDefault('`unbreakable`', this.conversion);
    }
  }

  private convertEnchantments(key: string, component: string): void {
    const entries = this.takeList(key);
    if (!entries) {
      const isHidden = (this.hideFlags & HIDE_FLAGS[component]!) !== 0;
      // Keeps enchantments hidden that are added to the item later.
      if (isHidden && component === 'enchantments' && !this.conversion.isFilter) {
        this.setWithTooltip(component, { levels: {} });
      }
      return;
    }
    const enchantments = entries.filter(isObject).filter((entry) => entry.id !== undefined);
    if (this.conversion.isFilter) {
      this.setEnchantmentFilter(component, entries, enchantments);
      return;
    }
    const levels: DataObject = {};
    for (const { id, lvl } of enchantments) {
      if (typeof id !== 'string' || !isKnownEnchantment(currentEnchantmentId(id))) {
        this.conversion.report.warning(
          `The unknown enchantment "${String(id)}" was removed because the game no longer accepts it.`,
        );
        continue;
      }
      const level = toInteger(lvl ?? 0);
      levels[fullId(currentEnchantmentId(id))] =
        typeof level === 'number' ? Math.min(Math.max(level, 0), 255) : level;
    }
    if (Object.keys(levels).length > 0) this.setWithTooltip(component, { levels });
    // A list without a valid enchantment was a common way to make an item glint.
    else if (component === 'enchantments' && entries.length > 0) {
      this.set('enchantment_glint_override', true);
    }
  }

  private setEnchantmentFilter(
    component: string,
    entries: DataValue[],
    enchantments: DataObject[],
  ): void {
    if (entries.length === 0) return;
    if (enchantments.some(({ id, lvl }) => typeof id !== 'string' || lvl === undefined)) {
      this.conversion.report.unsupported(
        'Enchantments are now stored as a map of levels, so data checks need the level. Use `execute if items` with an `enchantments` predicate, or a predicate file, to accept any level.',
      );
      return;
    }
    const levels = enchantments.map(({ id, lvl }) => [
      fullId(currentEnchantmentId(id as string)),
      toInteger(lvl!),
    ]);
    this.set(component, levels.length > 0 ? { levels: Object.fromEntries(levels) } : {});
  }

  private convertDisplay(): void {
    const display = this.takeObject('display');
    if (!display) return;
    const { Name, Lore, LocName, color, MapColor, ...other } = display;
    if (Name === undefined) {
      if (typeof LocName === 'string') {
        this.set('item_name', JSON.stringify({ translate: LocName }));
      }
    } else {
      const name = this.convertItemText(Name, 'name');
      if (name !== undefined)
        this.set(this.isStandardName(name) ? 'item_name' : 'custom_name', name);
    }
    if (Array.isArray(Lore)) {
      const lines = Lore.map((line) => this.convertItemText(line, 'lore'));
      this.set(
        'lore',
        lines.filter((line) => line !== undefined),
      );
    } else if (Lore !== undefined) {
      other.Lore = Lore;
    }
    if (color !== undefined) this.setWithTooltip('dyed_color', { rgb: toInteger(color) });
    if (MapColor !== undefined) this.set('map_color', toInteger(MapColor));
    if (Object.keys(other).length > 0) this.rest.display = other;
  }

  /** The game itself now names explorer maps and ominous banners with `item_name`. */
  private isStandardName(name: DataValue): boolean {
    if (typeof name !== 'string') return false;
    const isMap = this.is('filled_map') && /"translate":\s*"filled_map\.[a-z_]+"/.test(name);
    const isBanner = /"translate":\s*"block\.minecraft\.ominous_banner"/.test(name);
    return isMap || (isBanner && this.is('white_banner'));
  }

  private convertItemText(text: DataValue, use: string): DataValue | undefined {
    if (typeof text !== 'string') return isMacro(text) ? text : undefined;
    if (!isValidText(text)) {
      this.conversion.report.warning(
        `The ${use} \`${text}\` was removed because it is not a valid JSON text component. The game used to ignore it and now rejects the item.`,
      );
      return undefined;
    }
    if (!this.conversion.isFilter) return convertTextString(text, this.conversion);
    const stored = storedItemText(text);
    if (stored === undefined) {
      this.conversion.report.unsupported(
        `The game now rewrites the ${use} of an item in its own style, so this check probably fails. Compare it with the output of \`data get\`, or mark the item with \`custom_data\`.`,
      );
    }
    return stored ?? text;
  }

  private convertAttributeModifiers(): void {
    const modifiers = convertAttributeModifiers(
      this.takeList('AttributeModifiers'),
      { item: this.item, isHidden: (this.hideFlags & HIDE_FLAGS.attribute_modifiers!) !== 0 },
      this.conversion,
    );
    if (modifiers) this.setWithTooltip('attribute_modifiers', { modifiers });
  }

  private convertAdventureRules(key: string, component: string): void {
    const blocks = this.takeList(key);
    if (!blocks) return;
    this.setWithTooltip(component, {
      predicates: blocks.map((block) => this.convertBlockRule(block)),
    });
  }

  /** `furnace[lit=true]{Items:[]}` becomes a block predicate. */
  private convertBlockRule(rule: DataValue): DataValue {
    if (typeof rule !== 'string') return rule;
    const { head, brackets = [], data } = parseStructuredArgument(rule);
    const isTag = head.startsWith('#');
    const predicate: DataObject = { blocks: isTag ? `#${fullId(head.slice(1))}` : fullId(head) };
    if (brackets.length > 0) {
      predicate.state = Object.fromEntries(
        brackets.map(({ key, value }) => [key.trim(), value.trim()]),
      );
    }
    if (data !== '') predicate.nbt = convertFilterText(data, this.conversion);
    return predicate;
  }

  private convertTrim(): void {
    const trim = this.takeObject('Trim');
    if (!trim) return;
    if (this.conversion.isFilter) {
      for (const property of ['material', 'pattern']) {
        const id = trim[property];
        if (typeof id === 'string') trim[property] = fullId(id);
      }
    }
    this.setWithTooltip('trim', trim);
  }

  /** Converts data for the block or entity that the item places. */
  private convertPlacement(): void {
    const state = this.takeObject('BlockStateTag');
    if (state) {
      this.set(
        'block_state',
        Object.fromEntries(
          Object.entries(state).map(([key, value]) => [key, convertBlockStateValue(value!)]),
        ),
      );
    }
    const blockEntity = this.takeObject('BlockEntityTag');
    if (blockEntity) {
      const { components, rest } = convertBlockEntityTag(blockEntity, this.item, this.conversion);
      Object.assign(this.components, components);
      if (rest) this.rest.BlockEntityTag = rest;
    }
    this.convertEntityTag();
  }

  private convertEntityTag(): void {
    const tag = this.takeObject('EntityTag');
    if (!tag) return;
    const spawned = this.item && entityOf(this.item);
    const type = typeof tag.id === 'string' ? tag.id : spawned;
    const entity = convertEntity(tag, type, this.conversion);
    if (this.conversion.isFilter || type !== undefined) {
      const id = !this.conversion.isFilter && entity.id === undefined ? { id: type } : {};
      this.set('entity_data', { ...id, ...entity });
      return;
    }
    if (this.item === undefined) {
      this.conversion.report.unsupported(
        '`EntityTag` became the component `entity_data`, which needs the `id` of the entity. Add it to the data.',
      );
    }
    // Items that do not spawn an entity can only have used this as custom data.
    this.rest.EntityTag = tag;
  }

  private convertItemSpecificData(): void {
    if (this.mayBe(...POTIONS)) this.convertPotion();
    if (this.mayBe('crossbow')) this.convertCrossbow();
    if (this.is('bundle')) this.setItems('Items', 'bundle_contents');
    if (this.is('filled_map') && 'map' in this.rest) {
      this.set('map_id', toInteger(this.take('map')!));
    }
    if (this.mayBe('filled_map')) this.convertMapDecorations();
    if (this.is('writable_book')) this.convertWritableBook();
    if (this.is('written_book')) this.convertWrittenBook();
    if (this.is('suspicious_stew')) {
      const effects = this.takeList('effects');
      if (effects) this.set('suspicious_stew_effects', convertEffects(effects, this.conversion));
    }
    if (this.mayBe('debug_stick')) this.move('DebugProperty', 'debug_stick_state');
    if (this.is(...MOB_BUCKETS)) this.convertMobBucket();
    if (this.is('goat_horn')) {
      const instrument = this.takeText('instrument');
      if (instrument) this.set('instrument', fullId(instrument));
    }
    if (this.is('knowledge_book')) this.move('Recipes', 'recipes');
    if (this.mayBe('compass')) this.convertLodestone();
    if (this.mayBe('firework_rocket')) this.convertFireworks();
    if (this.mayBe('firework_star')) {
      const explosion = this.takeObject('Explosion');
      if (explosion) this.set('firework_explosion', convertExplosion(explosion, this.conversion));
    }
    if (this.mayBe('player_head') && 'SkullOwner' in this.rest) {
      this.set('profile', convertProfile(this.take('SkullOwner')!));
    }
  }

  private move(key: string, component: string): void {
    const value = this.take(key);
    if (value !== undefined) this.set(component, value);
  }

  private convertPotion(): void {
    const potion = this.take('Potion');
    const color = this.take('CustomPotionColor');
    const effects = this.take('custom_potion_effects');
    const contents = convertPotionContents({ potion, color, effects }, this.conversion);
    if (Object.keys(contents).length > 0) this.set('potion_contents', contents);
  }

  private convertCrossbow(): void {
    const isCharged = this.take('Charged');
    if (this.rest.ChargedProjectiles !== undefined) {
      this.setItems('ChargedProjectiles', 'charged_projectiles');
    } else if (this.conversion.isFilter && isTrue(isCharged)) {
      this.set('charged_projectiles', [{}]);
    } else if (this.conversion.isFilter && isCharged !== undefined) {
      reportOmittedDefault('`charged_projectiles`', this.conversion);
    }
  }

  private setItems(key: string, component: string): void {
    const items = this.takeList(key);
    if (!items) return;
    const converted = items
      .map((item) => convertGameData(item, this.conversion, 'Items'))
      // These components cannot contain empty stacks.
      .filter((item) => this.conversion.isFilter || !isEmptyObject(item));
    if (converted.length > 0) this.set(component, converted);
  }

  private convertMapDecorations(): void {
    const decorations = this.takeList('Decorations');
    if (!decorations) return;
    this.set(
      'map_decorations',
      Object.fromEntries(
        decorations.filter(isObject).map(({ id, type, x, z, rot }) => {
          const name = MAP_DECORATIONS[asNumber(type) ?? 0] ?? 'player';
          const decoration = {
            type: `minecraft:${name}`,
            x: x ?? 0,
            z: z ?? 0,
            rotation: rot ?? 0,
          };
          return [typeof id === 'string' ? id : '', decoration];
        }),
      ),
    );
  }

  private takePages(convert: (page: string) => DataValue): DataValue[] | undefined {
    const pages = this.takeList('pages');
    const filteredPages = this.takeObject('filtered_pages') ?? {};
    return pages?.map((page, index) => {
      const text = typeof page === 'string' ? convert(page) : page;
      const filtered = filteredPages[index];
      return typeof filtered === 'string' ? { raw: text, filtered: convert(filtered) } : text;
    });
  }

  private convertWritableBook(): void {
    const pages = this.takePages((page) => page);
    if (pages) this.set('writable_book_content', { pages: this.asStoredPages(pages) });
  }

  private convertWrittenBook(): void {
    const pages = this.takePages((page) => convertTextString(page, this.conversion));
    const { isFilter, report } = this.conversion;
    const content: DataObject = pages ? { pages: this.asStoredPages(pages) } : {};
    const title = this.takeText('title');
    const filteredTitle = this.takeText('filtered_title');
    if (title !== undefined && title.length > 32 && !title.includes('$(')) {
      report.warning('Book titles can no longer be longer than 32 characters. It was shortened.');
    }
    const author = this.takeText('author');
    const raw = title?.includes('$(') ? title : title?.slice(0, 32);
    if (isFilter) {
      if (raw !== undefined) content.title = { raw };
    } else {
      content.title =
        filteredTitle === undefined ? (raw ?? '') : { raw: raw ?? '', filtered: filteredTitle };
    }
    if (author !== undefined || !isFilter) content.author = author ?? '';
    const generation = this.take('generation');
    if (generation !== undefined) content.generation = toInteger(generation);
    const isResolved = this.take('resolved');
    if (isResolved !== undefined) content.resolved = toBoolean(isResolved);
    if (Object.keys(content).length > 0) this.set('written_book_content', content);
  }

  /** The game always stores pages as objects, although it also accepts plain strings. */
  private asStoredPages(pages: DataValue[]): DataValue[] {
    return this.conversion.isFilter ? pages.map((raw) => (isObject(raw) ? raw : { raw })) : pages;
  }

  private convertMobBucket(): void {
    const keys = MOB_BUCKET_KEYS.filter((key) => key in this.rest);
    if (keys.length === 0) return;
    this.set(
      'bucket_entity_data',
      Object.fromEntries(keys.map((key) => [key, this.take(key) as DataValue])),
    );
  }

  private convertLodestone(): void {
    const { LodestonePos: position, LodestoneDimension: dimension } = this.rest;
    if (position === undefined && dimension === undefined) return;
    delete this.rest.LodestonePos;
    delete this.rest.LodestoneDimension;
    const isTracked = this.take('LodestoneTracked');
    const tracker: DataObject = {};
    if (this.conversion.isFilter || (position !== undefined && dimension !== undefined)) {
      tracker.target = {
        ...(position === undefined ? {} : { pos: convertPosition(position, this.conversion) }),
        ...(dimension === undefined ? {} : { dimension }),
      };
    }
    if (isTracked !== undefined && !isTrue(isTracked)) tracker.tracked = false;
    this.set('lodestone_tracker', tracker);
  }

  private convertFireworks(): void {
    const fireworks = this.takeObject('Fireworks');
    if (!fireworks) return;
    const { Explosions, Flight } = fireworks;
    const converted: DataObject = {};
    if (Array.isArray(Explosions)) {
      converted.explosions = Explosions.map((explosion) =>
        isObject(explosion) ? convertExplosion(explosion, this.conversion) : explosion,
      );
    }
    // A rocket without a value did not have the default duration of 1.
    if (Flight !== undefined) {
      converted.flight_duration = this.conversion.isFilter ? Flight : toPlainNumber(Flight);
    } else if (!this.conversion.isFilter) converted.flight_duration = 0;
    this.set('fireworks', converted);
  }

  private reportAmbiguousKeys(): void {
    if (this.item !== undefined) return;
    const keys = Object.keys(this.rest).filter((key) => Object.hasOwn(ITEM_SPECIFIC_KEYS, key));
    for (const key of keys) {
      this.conversion.report.warning(
        `\`${key}\` was treated as custom data because the item is not known here. If it is the item property, use the component \`${ITEM_SPECIFIC_KEYS[key]}\`.`,
      );
    }
  }
}

function isEmptyObject(value: DataValue): boolean {
  return isObject(value) && Object.keys(value).length === 0;
}

function convertBlockStateValue(value: DataValue): DataValue {
  if (typeof value === 'string') return value;
  return value instanceof Literal ? String(asNumber(value) ?? value.text) : String(value);
}

export function convertExplosion(explosion: DataObject, { isFilter }: Conversion): DataObject {
  const { Type, Colors, FadeColors, Trail, Flicker } = explosion;
  const converted: DataObject = {};
  if (Type !== undefined || !isFilter) {
    converted.shape = FIREWORK_SHAPES[asNumber(Type) ?? 0] ?? 'small_ball';
  }
  if (Colors !== undefined) converted.colors = Colors;
  if (FadeColors !== undefined) converted.fade_colors = FadeColors;
  if (isTrue(Trail)) converted.has_trail = true;
  if (isTrue(Flicker)) converted.has_twinkle = true;
  return converted;
}

/** Converts a player name or a `SkullOwner` compound to a profile. */
export function convertProfile(owner: DataValue): DataValue {
  if (!isObject(owner)) return typeof owner === 'string' ? withValidName({ name: owner }) : owner;
  const { Id, Name, Properties } = owner;
  const profile = withValidName(typeof Name === 'string' ? { name: Name } : {});
  if (Id !== undefined && asIntegerList(Id)?.length !== 0) profile.id = Id;
  if (isObject(Properties)) {
    profile.properties = Object.entries(Properties).flatMap(([name, entries]) =>
      (Array.isArray(entries) ? entries : []).filter(isObject).map(({ Value, Signature }) => ({
        name,
        ...(Value === undefined ? {} : { value: Value }),
        ...(Signature === undefined ? {} : { signature: Signature }),
      })),
    );
  }
  return profile;
}

/** Names that no player can have were used as labels. They are now an error. */
function withValidName({ name }: { name?: string }): DataObject {
  const isValid = name !== undefined && /^(?:[!-~]{1,16}|.*\$\(.*)$/.test(name);
  return isValid ? { name } : {};
}
