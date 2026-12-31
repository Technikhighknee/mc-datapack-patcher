import {
  type Command,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  moveResources,
  type Operation,
  type Reporter,
  renameKey,
  replaceProperties,
  updateCommands,
  updateJson,
  withNamespace,
} from '#patch-api';

/** `minecraft:textures/gui/stone.png` becomes `minecraft:gui/stone`. */
export function convertAdvancementBackground(
  advancement: DataValue,
  { report }: { report: Reporter },
): void {
  if (!isObject(advancement) || !isObject(advancement.display)) return;
  const { display } = advancement;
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

const RENAMED_TAG = /^#(minecraft:)?dead_bush_may_place_on$/;
const OLD_LODESTONE_ADVANCEMENT = 'nether/use_lodestone';
const NEW_LODESTONE_ADVANCEMENT = 'adventure/use_lodestone';

export const renameVanillaResources: Operation[] = [
  moveResources('tags/block', {
    'minecraft:dead_bush_may_place_on': 'minecraft:dry_vegetation_may_place_on',
  }),
  updateJson({
    title: 'Rename the block tag `dead_bush_may_place_on` to `dry_vegetation_may_place_on`',
    in: undefined,
    update: (json) => mapStrings(json, renameTag),
  }),
  updateCommands({
    title: 'Rename the block tag `dead_bush_may_place_on` in commands',
    commands: ['execute', 'fill', 'clone'],
    update: (command) => {
      command.args = command.args.map(renameTag);
    },
  }),
  moveResources('advancement', {
    [`minecraft:${OLD_LODESTONE_ADVANCEMENT}`]: `minecraft:${NEW_LODESTONE_ADVANCEMENT}`,
  }),
  updateJson({
    title: 'Rename the advancement `nether/use_lodestone` to `adventure/use_lodestone`',
    in: undefined,
    update: (json, { file }) => {
      renameLodestoneAdvancement(json, file.registry === 'advancement');
    },
  }),
  updateCommands({
    title: 'Rename the advancement `nether/use_lodestone` in commands',
    update: renameLodestoneInCommand,
  }),
];

function renameTag(text: string): string {
  return text.replace(RENAMED_TAG, '#$1dry_vegetation_may_place_on');
}

function mapStrings(value: DataValue, transform: (text: string) => string): DataValue {
  if (typeof value === 'string') return transform(value);
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, transform));
  if (isObject(value)) {
    for (const [key, child] of Object.entries(value)) value[key] = mapStrings(child!, transform);
  }
  return value;
}

function renameLodestoneAdvancement(value: DataValue, isAdvancement: boolean): void {
  if (Array.isArray(value)) for (const item of value) renameLodestoneAdvancement(item, false);
  if (!isObject(value)) return;
  if (isAdvancement && isSameId(value.parent, OLD_LODESTONE_ADVANCEMENT)) {
    value.parent = `minecraft:${NEW_LODESTONE_ADVANCEMENT}`;
  }
  if (isObject(value.advancements)) {
    for (const prefix of ['', 'minecraft:']) {
      if (prefix + NEW_LODESTONE_ADVANCEMENT in value.advancements) continue;
      renameKey(
        value.advancements,
        prefix + OLD_LODESTONE_ADVANCEMENT,
        prefix + NEW_LODESTONE_ADVANCEMENT,
      );
    }
  }
  for (const child of Object.values(value)) renameLodestoneAdvancement(child!, false);
}

function renameLodestoneInCommand(command: Command): void {
  const isAdvancementCommand = /^(?:minecraft:)?advancement$/.test(command.name);
  command.args = command.args.map((argument, index) => {
    if (index >= command.freeTextStart) return argument;
    if (isAdvancementCommand) {
      return argument.replace(
        /^(minecraft:)?nether\/use_lodestone$/,
        `$1${NEW_LODESTONE_ADVANCEMENT}`,
      );
    }
    if (!argument.startsWith('@')) return argument;
    return argument.replace(
      /(advancements=\{[^@]*?(?<![a-z0-9_:/.-]))(minecraft:)?nether\/use_lodestone(?==)/,
      `$1$2${NEW_LODESTONE_ADVANCEMENT}`,
    );
  });
}

const REMOVED_FEATURES = ['fancy_oak_bees_0002', 'oak_bees_0002', 'trees_birch_and_oak'];

/** Reports identifiers that other files and commands may still use. */
export const reportRemovedResources: Operation[] = [
  customOperation('Report uses of removed vanilla features', (context) => {
    for (const registry of ['worldgen/configured_feature', 'worldgen/placed_feature']) {
      const defined = new Set(context.resources(registry).map((file) => file.id));
      const users =
        registry === 'worldgen/placed_feature'
          ? ['worldgen/biome', 'worldgen/configured_feature', 'tags/worldgen/placed_feature']
          : ['worldgen/placed_feature', 'tags/worldgen/configured_feature'];
      for (const { path } of users.flatMap((user) => context.resources(user))) {
        const json = context.readJson(path);
        if (json === undefined) continue;
        mapStrings(json, (text) => {
          const isRemoved = REMOVED_FEATURES.some((name) => isSameId(text, name));
          if (isRemoved && !defined.has(withNamespace(text))) {
            context.reportAt(path).unsupported(removedFeatureMessage(text));
          }
          return text;
        });
      }
    }
  }),
  updateCommands({
    title: 'Report removed vanilla features in `/place`',
    commands: 'place',
    update: ({ args }, { report }) => {
      const id = args[0] === 'feature' ? args[1] : undefined;
      if (REMOVED_FEATURES.some((name) => isSameId(id, name))) {
        report.unsupported(removedFeatureMessage(id!));
      }
    },
  }),
  customOperation('Report changed cat variant tags', (context) => {
    for (const { path, id } of context.resources('tags/cat_variant')) {
      if (id !== 'minecraft:default_spawns' && id !== 'minecraft:full_moon_spawns') continue;
      context
        .reportAt(path)
        .unsupported(
          'The game no longer uses this tag. Set `spawn_conditions` in the files of `cat_variant` instead.',
        );
    }
  }),
];

function removedFeatureMessage(id: string): string {
  return `The vanilla feature "${id}" was removed. Use "${id}_leaf_litter", which also places leaf litter, or add the old feature to your datapack.`;
}
