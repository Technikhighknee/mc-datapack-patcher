import {
  type Change,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Operation,
  type Reporter,
  reference,
  replaceProperties,
  type,
  type Usage,
  withNamespace,
} from '#patch-api';

export const RESOURCE_CHANGES: Change[] = [
  {
    title: 'Backgrounds of advancements have no `textures/` and `.png`',
    at: type('RootAdvancementDisplay'),
    update: convertBackground,
    mentions: ['background'],
  },
  {
    title: 'The block tag `dead_bush_may_place_on` is called `dry_vegetation_may_place_on`',
    at: reference('tags/block'),
    rename: { dead_bush_may_place_on: 'dry_vegetation_may_place_on' },
  },
  {
    title: 'The advancement `nether/use_lodestone` is called `adventure/use_lodestone`',
    at: reference('advancement'),
    rename: { 'nether/use_lodestone': 'adventure/use_lodestone' },
  },
  {
    title: 'Some trees of the game also place leaf litter',
    at: [reference('worldgen/placed_feature'), reference('worldgen/configured_feature')],
    rename: {
      fancy_oak_bees_0002: 'fancy_oak_bees_0002_leaf_litter',
      oak_bees_0002: 'oak_bees_0002_leaf_litter',
      trees_birch_and_oak: 'trees_birch_and_oak_leaf_litter',
    },
    difference:
      'This uses a feature of the game that was replaced by one that also places leaf litter. Add the old feature to your datapack if you do not want it.',
  },
  {
    title: 'The sound `entity.wolf.howl` was removed',
    at: reference('sound_event'),
    rename: { 'entity.wolf.howl': 'entity.wolf.growl' },
    difference:
      'The sound `entity.wolf.howl` was removed. The closest sound that remains is `entity.wolf.growl`. Add the old sound to a resource pack if you need it.',
  },
];

/** `minecraft:textures/gui/stone.png` becomes `minecraft:gui/stone`. */
function convertBackground(display: DataObject, { report }: Usage): void {
  if (typeof display.background !== 'string') return;
  const match = /^([^:]*:)?textures\/(.+)\.png$/.exec(display.background);
  if (match) display.background = `${match[1] ?? ''}${match[2]}`;
  else {
    report.unsupported(
      `The background "${display.background}" of an advancement must now be the path of a texture without \`textures/\` and \`.png\`. Move the texture into \`textures/\` of your resource pack.`,
    );
  }
}

const WOLF_TEXTURES: Record<string, string> = {
  angry_texture: 'angry',
  tame_texture: 'tame',
  wild_texture: 'wild',
};

export function convertWolfVariant(variant: DataValue, { file }: { file: { id: string } }): void {
  if (!isObject(variant) || variant.assets !== undefined) return;
  const assets: DataObject = {};
  for (const [from, to] of Object.entries(WOLF_TEXTURES)) assets[to] = variant[from];
  const { biomes } = variant;
  const spawnConditions: DataValue[] = [];
  if (biomes !== undefined) {
    spawnConditions.push({ condition: { type: 'minecraft:biome', biomes }, priority: 1 });
  }
  if (file.id === 'minecraft:pale') {
    // The game used this variant in all biomes without another one.
    spawnConditions.push({ priority: 0 });
  }
  replaceProperties(variant, [
    ['assets', assets],
    ['spawn_conditions', spawnConditions],
  ]);
}

const VANILLA_TRIM_PATTERNS = [
  'bolt',
  'coast',
  'dune',
  'eye',
  'flow',
  'host',
  'raiser',
  'rib',
  'sentry',
  'shaper',
  'silence',
  'snout',
  'spire',
  'tide',
  'vex',
  'ward',
  'wayfinder',
  'wild',
];

/** Trim patterns used to name their template. Now the recipe names the pattern. */
export function moveTrimPatternsToRecipes(): Operation {
  return customOperation(
    'Move the template of trim patterns to `pattern` of `smithing_trim` recipes',
    (context) => {
      const patterns = new Map<string, Set<string>>();
      const addPattern = (template: string, pattern: string) => {
        const id = withNamespace(template);
        patterns.set(id, (patterns.get(id) ?? new Set()).add(pattern));
      };
      const files = context.resources('trim_pattern').map((file) => ({
        ...file,
        json: context.readJson(file.path),
      }));
      const overridden = new Set(files.map((file) => file.id));
      for (const name of VANILLA_TRIM_PATTERNS) {
        const id = `minecraft:${name}`;
        if (!overridden.has(id)) addPattern(`${name}_armor_trim_smithing_template`, id);
      }
      for (const { path, id, json } of files) {
        if (!isObject(json) || typeof json.template_item !== 'string') continue;
        addPattern(json.template_item, id);
        delete json.template_item;
        context.writeJson(path, json);
      }
      for (const { path } of context.resources('recipe')) {
        const recipe = context.readJson(path);
        if (!isObject(recipe) || !isSameId(recipe.type, 'smithing_trim')) continue;
        if (recipe.pattern !== undefined) continue;
        const { template } = recipe;
        const candidates =
          typeof template === 'string' ? [...(patterns.get(withNamespace(template)) ?? [])] : [];
        if (candidates.length === 1) recipe.pattern = candidates[0];
        else {
          context
            .reportAt(path)
            .unsupported(
              'Recipes of the type `smithing_trim` now require a `pattern`, which cannot be derived from `template`. Add the id of the trim pattern, with one recipe per pattern.',
            );
        }
        context.writeJson(path, recipe);
      }
    },
  );
}

const VANILLA_TRIM_MATERIALS: Record<string, string> = {
  'minecraft:amethyst': 'amethyst_shard',
  'minecraft:copper': 'copper_ingot',
  'minecraft:diamond': 'diamond',
  'minecraft:emerald': 'emerald',
  'minecraft:gold': 'gold_ingot',
  'minecraft:iron': 'iron_ingot',
  'minecraft:lapis': 'lapis_lazuli',
  'minecraft:netherite': 'netherite_ingot',
  'minecraft:quartz': 'quartz',
  'minecraft:redstone': 'redstone',
  'minecraft:resin': 'resin_brick',
};

/** Items now name their trim material with a component, which datapacks cannot add to an item type. */
export function convertTrimMaterial(
  material: DataValue,
  { file, report }: { file: { id: string }; report: Reporter },
): void {
  if (!isObject(material) || material.ingredient === undefined) return;
  const { ingredient } = material;
  delete material.ingredient;
  if (isSameId(ingredient, VANILLA_TRIM_MATERIALS[file.id] ?? '')) return;
  report.unsupported(
    `Trim materials no longer name their item. Give the item "${ingredient}" the component \`provides_trim_material="${file.id}"\` wherever players obtain it.`,
  );
}

export function reportIncompleteSmithing(
  recipe: DataValue,
  { report }: { report: Reporter },
): void {
  if (!isObject(recipe)) return;
  const required = isSameId(recipe.type, 'smithing_trim')
    ? ['template', 'base', 'addition']
    : isSameId(recipe.type, 'smithing_transform')
      ? ['base']
      : [];
  const missing = required.filter((property) => recipe[property] === undefined);
  if (missing.length > 0) {
    report.unsupported(
      `This smithing recipe has no \`${missing.join('`, `')}\`, which is now an error. It could never be used, so add the ingredient or delete the recipe.`,
    );
  }
}

/** All biomes must list features in the same order, and vanilla swapped these two. */
export function swapBiomeFeatures(biome: DataValue): void {
  if (!isObject(biome) || !Array.isArray(biome.features)) return;
  for (const step of biome.features) {
    if (!Array.isArray(step)) continue;
    const sugarCane = step.findIndex((id) => isSameId(id, 'patch_sugar_cane'));
    const pumpkin = step.findIndex((id) => isSameId(id, 'patch_pumpkin'));
    if (sugarCane < 0 || pumpkin < sugarCane) continue;
    [step[sugarCane], step[pumpkin]] = [step[pumpkin]!, step[sugarCane]!];
  }
}

/** The game has no tags for the variants of cats anymore. */
export const reportCatTags: Operation = customOperation(
  'Report tags that decided where cats spawn',
  (context) => {
    for (const { path, id } of context.resources('tags/cat_variant')) {
      if (id !== 'minecraft:default_spawns' && id !== 'minecraft:full_moon_spawns') continue;
      context
        .reportAt(path)
        .unsupported(
          'The game no longer uses this tag. Set `spawn_conditions` in the files of `cat_variant` instead.',
        );
    }
  },
);
