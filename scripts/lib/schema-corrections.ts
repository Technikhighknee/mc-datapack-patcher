import type {
  SchemaData,
  SchemaField,
  SchemaType,
} from '../../src/minecraft/schema/schema-types.ts';

/**
 * The schema is maintained by a third party, and nobody guarantees that it is right. Where it
 * contradicts the official servers, the servers win. Every correction states how this was
 * observed. Correcting something that the schema no longer contains is an error, so outdated
 * corrections are noticed.
 */
interface Correction {
  type: string;
  evidence: string;
  correct: (type: SchemaType) => void;
}

const FIXTURES = 'The servers load this, as the server validation of the fixtures shows.';

const ANY_RANGE: SchemaType = {
  kind: 'struct',
  fields: ['min', 'max'].map((key) => ({ key, type: { kind: 'any' }, optional: true })),
};

/** States of blocks and fluids. Before 1.20.2, numbers and booleans were accepted as well. */
const STATES: SchemaType = {
  kind: 'struct',
  fields: [
    {
      key: { kind: 'string' },
      type: {
        kind: 'union',
        members: [
          { kind: 'string' },
          {
            kind: 'struct',
            fields: ['min', 'max'].map((key) => ({
              key,
              type: { kind: 'string' },
              optional: true,
            })),
          },
        ],
      },
    },
  ],
};

const RENAMED_ARMOR =
  'The fixture `entity_data` of 1.20.4-to-1.20.5: horses stored their armor in `ArmorItem` and llamas their carpet in `DecorItem` until `body_armor_item` replaced both.';

const BEFORE_1_14 = 'The official server of 1.14 converts these properties of older worlds';

const OFFICIAL_LIMITS = 'The limits in the code of the official servers of 26.1.2 and 26.4.1.';

/** Types and their properties. */
const UNLIMITED: [type: string, ...keys: string[]][] = [
  ['::java::data::damage_type::DamageType', 'exhaustion'],
  ['::java::data::worldgen::dimension::DimensionType', 'ambient_light'],
  ['::java::data::worldgen::biome::BiomeSoundAdditions', 'tick_chance'],
  ['::java::data::util::BinomialIntGenerator', 'n', 'p'],
  ['::java::data::advancement::predicate::LocationPredicateLight', 'light'],
  ['::java::data::worldgen::carver::CaveConfig', 'thickness'],
  [
    '::java::data::worldgen::processor_list::LinearPos',
    'min_chance',
    'max_chance',
    'min_dist',
    'max_dist',
  ],
];

const CORRECTIONS: Correction[] = [
  {
    type: '::java::data::worldgen::feature::GeodeConfig',
    evidence: OFFICIAL_LIMITS,
    correct: (type) => limit(argumentOf(fieldOf(type, 'point_offset').type), 0, 10),
  },
  {
    type: '::java::data::worldgen::feature::FillLayerConfig',
    evidence: `${OFFICIAL_LIMITS} A layer can be at any height of the largest possible world.`,
    correct: (type) => limit(fieldOf(type, 'height').type, 0, 4064),
  },
  {
    type: '::java::data::worldgen::feature::LargeSpeleothemConfig',
    evidence: OFFICIAL_LIMITS,
    correct: (type) => {
      limit(fieldOf(type, 'min_bluntness_for_wind').type, 0, 5);
      limit(fieldOf(type, 'max_column_radius_to_cave_height_ratio').type, 0.1, 1);
    },
  },
  ...UNLIMITED.map(([type, ...keys]) => ({
    type,
    evidence: 'The code of the official server of 26.1.2 reads these numbers without any limits.',
    correct: (target: SchemaType) => {
      for (const key of keys) removeLimits(target, key);
    },
  })),
  {
    type: '::java::data::loot::SingletonPoolEntry',
    evidence: 'The servers from 1.20.5 to 1.21.5 load entries with the weights 0 and -1.',
    correct: (type) => removeMinimum(fieldOf(type, 'weight').type),
  },
  {
    type: '::java::world::component::item::EnchantmentLevels',
    evidence: 'The servers of 1.20.5 and 1.21.1 load the level 0. Since 1.21.2, it is an error.',
    correct: (type) => {
      const [levels] = (type as { fields: KeyedField[] }).fields;
      const number = levels!.type;
      levels!.type = {
        kind: 'union',
        members: [
          { ...number, min: 0, until: '1.21.2' } as SchemaType,
          { ...number, since: '1.21.2' } as SchemaType,
        ],
      };
    },
  },
  {
    type: '::java::world::component::item::Tool',
    evidence: OFFICIAL_LIMITS,
    correct: (type) => limit(fieldOf(type, 'damage_per_block').type, 0),
  },
  {
    type: '::java::world::component::item::TeleportRandomlyConsumeEffect',
    evidence: `${OFFICIAL_LIMITS} The diameter must be above 0.`,
    correct: (type) => limit(fieldOf(type, 'diameter').type, 0),
  },
  ...['IngredientItem', 'ItemResult'].map((name) => ({
    type: `::java::data::recipe::${name}`,
    evidence:
      'All servers from 1.19.4 to 1.21.1 ignore crafting recipes with air, as an ingredient and as a result.',
    correct: (type: SchemaType) => {
      fieldOf(type, 'item').type.excluded = ['air'];
    },
  })),
  {
    type: '::java::world::item::ItemBase',
    evidence:
      'The fixture `grass` of 1.20.2-to-1.20.3: these lists contain blocks like `execute if block` does, e.g. `#minecraft:dirt` or `chest[facing=north]`.',
    correct: (type) => {
      for (const key of ['CanDestroy', 'CanPlaceOn']) {
        const list = fieldOf(type, key).type as { item: SchemaType };
        list.item = { kind: 'string', holds: { format: 'block-predicate' } };
      }
    },
  },
  {
    type: '::java::world::item::shield::Shield',
    evidence:
      'Shields and banners store the same block entity data, which `/give` accepts for both.',
    correct: (type) => {
      const data = fieldOf(type, 'BlockEntityTag').type as { fields: SchemaField[] };
      data.fields.unshift({
        spread: { kind: 'reference', path: '::java::world::block::banner::Banner' },
      });
    },
  },
  {
    type: '::java::world::entity::mob::breedable::horse::Horse',
    evidence: RENAMED_ARMOR,
    correct: (type) => addItem(type, 'ArmorItem', '1.20.5'),
  },
  {
    type: '::java::world::entity::mob::breedable::horse::Llama',
    evidence: RENAMED_ARMOR,
    correct: (type) => addItem(type, 'DecorItem', '1.20.5'),
  },
  {
    type: '::java::world::entity::projectile::arrow::Arrow',
    evidence: 'Tipped arrows store a potion such as `minecraft:strong_harming`, not an effect.',
    correct: (type) => {
      fieldOf(type, 'Potion').type = { kind: 'string', registry: 'potion' };
    },
  },
  {
    type: '::java::data::advancement::RootAdvancementDisplay',
    evidence:
      'The servers from 1.16.5 to 26.2 load advancements with neither `parent` nor `background`. 26.3 rejects them.',
    correct: (type) => {
      const background = fieldOf(type, 'background');
      replaceField(type, background, [
        { ...background, optional: true, until: '26.3' },
        { ...background, since: '26.3' },
      ]);
    },
  },
  {
    type: '::java::data::advancement::Advancement',
    evidence: `${FIXTURES} An empty list of \`requirements\` means that all criteria are needed.`,
    correct: (type) => removeMinimum(fieldOf(type, 'requirements').type),
  },
  {
    type: '::java::data::advancement::trigger::RecipeCraftedTrigger',
    evidence: FIXTURES,
    correct: (type) => removeMinimum(fieldOf(argumentOf(type), 'ingredients').type),
  },
  {
    type: '::java::data::advancement::trigger::BeeNestDestroyedTrigger',
    evidence: FIXTURES,
    correct: (type) => allow(fieldOf(argumentOf(type), 'num_bees_inside'), ANY_RANGE),
  },
  {
    type: '::java::data::advancement::predicate::FluidPredicate',
    evidence: `${FIXTURES} Ranges of states are written as text, e.g. \`{"min": "2"}\`.`,
    correct: (type) => {
      fieldOf(type, 'state').type = STATES;
    },
  },
  {
    type: '::java::data::loot::condition::BlockStateProperty',
    evidence: `${FIXTURES} States can be ranges, e.g. \`{"min": "2", "max": "5"}\`.`,
    correct: (type) => {
      fieldOf(type, 'properties').type = STATES;
    },
  },
  {
    type: '::java::data::item_modifier::ItemModifier',
    evidence: `${FIXTURES} Lists of item modifiers can contain further lists before 1.20.5.`,
    correct: (type) => {
      const list = (type as { members: SchemaType[] }).members.find(({ kind }) => kind === 'list');
      const { item } = list as { item: { members: SchemaType[] } };
      item.members.push({
        kind: 'reference',
        path: '::java::data::item_modifier::ItemModifier',
        until: '1.20.5',
      });
    },
  },
  {
    type: '::java::data::chat_type::Narration',
    evidence: FIXTURES,
    correct: (type) => {
      fieldOf(type, 'priority').optional = true;
    },
  },
  {
    type: '::java::data::worldgen::carver::CarverDebugSettings',
    evidence: FIXTURES,
    correct: (type) => {
      for (const field of (type as { fields: SchemaField[] }).fields) {
        if ('key' in field) field.optional = true;
      }
    },
  },
  {
    type: '::java::data::worldgen::density_function::CubicSpline',
    evidence:
      'The server 1.18.2 loads splines whose `coordinate` refers to density functions. The schema allows this since 1.19.',
    correct: (type) => {
      const spline = (type as { members: SchemaType[] }).members.find(
        ({ kind }) => kind === 'struct',
      )!;
      const coordinate = (fieldOf(spline, 'coordinate').type as { members: SchemaType[] }).members;
      for (const member of coordinate) if (member.since === '1.19') member.since = '1.18.2';
    },
  },
  {
    type: '::java::data::worldgen::dimension::DimensionTypeRef',
    evidence: `${FIXTURES} Dimensions can contain their type in all versions, without a name.`,
    correct: (type) => {
      const inline = (type as { members: SchemaType[] }).members[1]!;
      delete inline.until;
      fieldOf(inline, 'name').optional = true;
    },
  },
  {
    type: '::java::data::worldgen::noise_settings::NoiseGeneratorSettingsRef',
    evidence: `${FIXTURES} Inline noise settings need no name, and 1.16.1 can already refer to presets.`,
    correct: (type) => {
      const [name, inline] = (type as { members: SchemaType[] }).members;
      delete name!.since;
      fieldOf(inline!, 'name').optional = true;
    },
  },
  {
    type: '::java::world::block::decorated_pot::DecoratedPot',
    evidence:
      'The code of the official servers: 1.19.4 only contains the name `shards`, and 1.20 contains `sherds`.',
    correct: (type) => {
      (type as { fields: SchemaField[] }).fields.push({
        key: 'shards',
        until: '1.20',
        type: { kind: 'list', item: { kind: 'string', registry: 'item' }, max: 4 },
        optional: true,
      });
    },
  },
  {
    type: '::java::world::entity::EntityBase',
    evidence:
      'Every entity has an `id`, which `/data get entity` shows. Before 1.16, every entity also stored the number of its `Dimension` (`Entity.saveWithoutId` in the official server of 1.15.2).',
    correct: (type) => {
      addField(type, { key: 'id', type: { kind: 'string', registry: 'entity_type' } });
      addField(type, { key: 'Dimension', until: '1.16', type: { kind: 'number', size: 'int' } });
    },
  },
  {
    type: '::java::world::block::jigsaw::Jigsaw',
    evidence:
      'The name of this property has a typing error in the official server of 1.15.2 (`JigsawBlockEntity`).',
    correct: (type) => {
      (fieldOf(type, 'attachment_type') as { key: string }).key = 'attachement_type';
    },
  },
  {
    type: '::java::world::entity::mob::breedable::villager::Villager',
    evidence: `${BEFORE_1_14} (\`VillagerDataFix\`).`,
    correct: (type) => {
      for (const key of ['Profession', 'Career', 'CareerLevel', 'Riches', 'Willing']) {
        addField(type, { key, until: '1.14', type: { kind: 'number', size: 'int' } });
      }
    },
  },
  {
    type: '::java::world::entity::mob::zombie::ZombieVillager',
    evidence: `${BEFORE_1_14} (\`VillagerDataFix\`).`,
    correct: (type) =>
      addField(type, { key: 'Profession', until: '1.14', type: { kind: 'number', size: 'int' } }),
  },
  {
    type: '::java::world::entity::mob::breedable::ocelot::Ocelot',
    evidence: `${BEFORE_1_14} (\`EntityCatSplitFix\`).`,
    correct: (type) => {
      addField(type, { key: 'CatType', until: '1.14', type: { kind: 'number', size: 'int' } });
      addField(type, { key: 'OwnerUUID', until: '1.14', type: { kind: 'string' } });
      addField(type, { key: 'Sitting', until: '1.14', type: { kind: 'boolean' } });
    },
  },
  {
    type: '::java::world::item::Display',
    evidence: 'The patch notes of 1.14: "Item lore tag now uses chat component syntax".',
    correct: (type) => {
      const lore = fieldOf(type, 'Lore');
      const text: SchemaType = { kind: 'list', item: { kind: 'string' } };
      addField(type, { key: 'Lore', until: '1.14', type: text });
      (lore as { since?: string }).since = '1.14';
    },
  },
];

export function correctSchema(data: SchemaData): SchemaData {
  const corrected = structuredClone(data);
  for (const { type, correct } of CORRECTIONS) {
    const target = corrected.types[type];
    const before = JSON.stringify(target);
    if (target) correct(target);
    if (!target || JSON.stringify(target) === before) {
      throw new Error(`The correction of ${type} no longer applies. Check whether it is needed.`);
    }
  }
  for (const [name, type] of Object.entries(corrected.types)) {
    if (SAVED_DATA.test(name)) forgetLimits(type);
  }
  return corrected;
}

/**
 * The game reads the saved data of entities, blocks and items without checking numbers. The schema
 * only describes which ones make sense.
 */
const SAVED_DATA = /^::java::(?:world::(?:entity|block|item)|util::game_event)::/;

function forgetLimits(part: unknown): void {
  if (typeof part !== 'object' || part === null) return;
  if ('kind' in part && part.kind === 'number') {
    Object.assign(part, { min: undefined, max: undefined });
  }
  for (const nested of Object.values(part)) forgetLimits(nested);
}

function fieldOf(type: SchemaType, key: string): KeyedField {
  const fields = type.kind === 'struct' ? type.fields : [];
  const field = fields.find((candidate) => 'key' in candidate && candidate.key === key);
  if (!field || !('key' in field)) throw new Error(`The schema has no field ${key}`);
  return field as KeyedField;
}

type KeyedField = SchemaField & { type: SchemaType; optional?: boolean };

function replaceField(type: SchemaType, field: SchemaField, replacements: SchemaField[]): void {
  const { fields } = type as { fields: SchemaField[] };
  fields.splice(fields.indexOf(field), 1, ...replacements);
}

function argumentOf(type: SchemaType): SchemaType {
  return (type as { args: SchemaType[] }).args[0]!;
}

function addItem(type: SchemaType, key: string, until: string): void {
  addField(type, {
    key,
    until,
    type: { kind: 'reference', path: '::java::world::item::ItemStack' },
  });
}

function addField(type: SchemaType, field: KeyedField): void {
  (type as { fields: SchemaField[] }).fields.push({ ...field, optional: true });
}

function limit(type: SchemaType, min: number, max?: number): void {
  Object.assign(type, { min, ...(max === undefined ? {} : { max }) });
}

function removeLimits(type: SchemaType, key: string): void {
  const field = fieldOf(type, key).type;
  const number = (field.kind === 'number' ? field : argumentOf(field)) as {
    min?: number;
    max?: number;
  };
  delete number.min;
  delete number.max;
}

function removeMinimum(type: SchemaType): void {
  delete (type as { min?: number }).min;
}

/** Accepts a further form of a value. */
function allow(field: { type: SchemaType }, alternative: SchemaType): void {
  field.type = { kind: 'union', members: [field.type, alternative] };
}
