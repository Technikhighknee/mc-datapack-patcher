import {
  asNumber,
  type Command,
  type DataObject,
  type DataValue,
  type ItemComponents,
  isObject,
  Literal,
  mapEmbeddedData,
  type Operation,
  parseStructuredArgument,
  type Reporter,
  renameKey,
  renderStructuredArgument,
  updateCommandData,
  updateCommands,
  updateItemComponent,
  updateObjects,
  withNamespace,
} from '#patch-api';

const POT_SIDES = ['back', 'left', 'right', 'front'];

/** Texts with these properties only work on signs that allow operator features. */
const OPERATOR_TEXT = /^(click_event|selector|score|nbt)$/;

const SIGN_NEEDS_PERMISSION =
  'Signs only run click events if their block data contains `allow_op_features:true`. Make sure that this field is set.';

const INTEGER_FIELDS = [
  'BrewTime',
  'cooking_time_spent',
  'cooking_total_time',
  'lit_time_remaining',
  'lit_total_time',
];

export const convertItemData: Operation[] = [
  updateItemComponent({
    title: 'Use item stacks for the sides of decorated pots in `pot_decorations`',
    component: 'pot_decorations',
    update: (components) => {
      const sherds = components.get('pot_decorations');
      if (Array.isArray(sherds)) components.set('pot_decorations', convertSherds(sherds));
    },
  }),
  updateItemComponent({
    title: 'Split `swing_animation` into `attack_animation` and `interact_animation`',
    component: 'swing_animation',
    update: splitSwingAnimation,
  }),
  updateItemComponent({
    title: 'Remove the component `map_color`',
    component: 'map_color',
    update: (components, report) => {
      components.delete('map_color');
      components.delete('!map_color');
      report.info(
        'The component `map_color` was removed without a replacement, because maps no longer have a tinted overlay.',
      );
    },
  }),
  ...['trim', 'provides_trim_material'].map((component) =>
    updateItemComponent({
      title: `Convert trim materials defined inside the component \`${component}\``,
      component,
      update: (components, report) => {
        const value = components.get(component);
        const material = component === 'trim' && isObject(value) ? value.material : value;
        if (isObject(material)) convertTrimMaterial(material, report);
      },
    }),
  ),
  updateObjects({
    title: 'Convert decorated pots, signs and potion predicates in JSON',
    in: undefined,
    update: (object) => {
      convertPotAndSign(object);
      convertPotionPredicate(object.predicates);
    },
  }),
  updateCommandData({
    title: 'Convert decorated pots, signs, furnaces and brewing stands in commands',
    update: (compound) => {
      convertPotAndSign(compound);
      convertPotionPredicate(compound.predicates);
      convertIntegerFields(compound);
    },
  }),
  updateCommands({
    title: 'Convert `potion_contents` predicates such as `potion[potion_contents~"healing"]`',
    update: convertPotionPredicateArguments,
  }),
  updateCommands({
    title: 'Report commands that change the text of signs',
    commands: 'data',
    update: (command, { report }) => {
      if (/\b(?:front|back)_text\.\S+ .*click_event/.test(command.syntax)) {
        report.warning(SIGN_NEEDS_PERMISSION);
      }
    },
  }),
];

export function convertTrimMaterial(material: DataObject, report: Reporter): void {
  if (typeof material.asset_name === 'string') {
    renameKey(material, 'asset_name', 'palette_id');
    material.palette_id = `minecraft:trim/${material.palette_id}`;
  }
  if (material.override_armor_assets !== undefined) {
    delete material.override_armor_assets;
    report.warning(
      'Trim materials can no longer override colors for specific armor. Use `trim_overrides` in the equipment assets of your resource pack instead of `override_armor_assets`.',
    );
  }
}

function convertSherds(sherds: DataValue[]): DataObject {
  const sides = sherds.flatMap((sherd, index): [string, DataValue][] => {
    const side = POT_SIDES[index];
    // Bricks stood for sides without a pattern.
    const hasPattern = typeof sherd === 'string' && withNamespace(sherd) !== 'minecraft:brick';
    return side && hasPattern ? [[side, { id: sherd }]] : [];
  });
  return Object.fromEntries(sides);
}

function splitSwingAnimation(components: ItemComponents): void {
  const animation = components.get('swing_animation');
  if (animation === undefined) {
    components.rename('swing_animation', 'attack_animation');
    components.markRemoved('interact_animation');
    return;
  }
  components.rename('swing_animation', 'attack_animation');
  components.set('interact_animation', structuredClone(animation));
}

function convertPotAndSign(blockEntity: DataObject): void {
  if (Array.isArray(blockEntity.sherds)) blockEntity.sherds = convertSherds(blockEntity.sherds);
  const isSign = isObject(blockEntity.front_text) || isObject(blockEntity.back_text);
  if (!isSign || blockEntity.allow_op_features !== undefined) return;
  if (
    needsOperatorFeatures(blockEntity.front_text) ||
    needsOperatorFeatures(blockEntity.back_text)
  ) {
    blockEntity.allow_op_features = true;
  }
}

function needsOperatorFeatures(value: DataValue | undefined): boolean {
  if (Array.isArray(value)) return value.some(needsOperatorFeatures);
  if (!isObject(value)) return false;
  return Object.entries(value).some(
    ([key, child]) => OPERATOR_TEXT.test(key) || needsOperatorFeatures(child),
  );
}

/** Commands that compare block data only match if the number types are the same. */
function convertIntegerFields(blockEntity: DataObject): void {
  for (const field of INTEGER_FIELDS) toInteger(blockEntity, field);
  // Furnace minecarts still store `Fuel` as a short, brewing stands stored it as a byte.
  const { Fuel: fuel } = blockEntity;
  if (fuel instanceof Literal && /b$/i.test(fuel.text)) toInteger(blockEntity, 'Fuel');
}

function toInteger(blockEntity: DataObject, field: string): void {
  const value = blockEntity[field];
  const number = value instanceof Literal ? asNumber(value) : undefined;
  if (number !== undefined) blockEntity[field] = number;
}

function convertPotionPredicate(predicates: DataValue | undefined): void {
  if (!isObject(predicates)) return;
  for (const key of ['potion_contents', 'minecraft:potion_contents']) {
    const potions = predicates[key];
    if (typeof potions === 'string' || Array.isArray(potions)) predicates[key] = { potions };
  }
}

function convertPotionPredicateArguments(command: Command): void {
  command.args = command.args.map((argument, index) => {
    if (index >= command.freeTextStart || !argument.includes('potion_contents')) return argument;
    const structured = parseStructuredArgument(argument);
    if (!structured.brackets) return argument;
    for (const entry of structured.brackets) {
      const isPredicate =
        entry.operator.trim() === '~' &&
        withNamespace(entry.key.trim().replace(/^!/, '')) === 'minecraft:potion_contents';
      if (isPredicate && !entry.value.startsWith('{')) entry.value = `{potions:${entry.value}}`;
    }
    return renderStructuredArgument(structured);
  });
}

/** Applies a conversion to the inline JSON or SNBT of the arguments that `isMatch` selects. */
export function convertInlineArguments(
  command: Command,
  isMatch: (index: number) => boolean,
  convert: (value: DataValue) => DataValue,
): void {
  command.args = command.args.map((argument, index) =>
    index < command.freeTextStart && /^[{[]/.test(argument) && isMatch(index)
      ? mapEmbeddedData(argument, convert)
      : argument,
  );
}
