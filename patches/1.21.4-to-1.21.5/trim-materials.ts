import {
  type DataObject,
  isObject,
  isSameId,
  type PatchContext,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';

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

/** Every slot in which players can hold items, one by one, because each has its own count. */
const SLOTS = [
  ...Array.from({ length: 36 }, (_, slot) => `container.${slot}`),
  'weapon.offhand',
  'player.cursor',
];

/**
 * Trim materials named their item. Now, the item names the material with a component, which
 * datapacks cannot add to all items of a type. So players get the component when they obtain one.
 */
export function moveIngredientsToItems(context: PatchContext): void {
  const materials = new Map<string, string>();
  for (const { path, id } of context.resources('trim_material')) {
    const material = context.readJson(path);
    if (!isObject(material) || material.ingredient === undefined) continue;
    const { ingredient, ...rest } = material;
    context.writeJson(path, rest);
    if (typeof ingredient !== 'string' || isSameId(ingredient, VANILLA_TRIM_MATERIALS[id] ?? '')) {
      continue;
    }
    const item = withNamespace(ingredient);
    const report = context.reportAt(path);
    const other = materials.get(item) ?? vanillaMaterialOf(item);
    if (other) {
      report.warning(
        `The item \`${item}\` already belongs to the trim material \`${other}\`. An item can only have one, so players cannot use this material at a smithing table.`,
      );
      continue;
    }
    materials.set(item, id);
    report.warning(
      `Trim materials no longer name their item. Instead, the item has the component \`provides_trim_material\`, which every \`${item}\` now gets as soon as a player holds it. It does not stack with the same item from a chest before players take it out.`,
    );
  }
  for (const [item, material] of materials) giveComponentToPlayers(context, item, material);
}

const vanillaMaterialOf = (item: string) =>
  Object.keys(VANILLA_TRIM_MATERIALS).find((id) => isSameId(VANILLA_TRIM_MATERIALS[id]!, item));

function giveComponentToPlayers(context: PatchContext, item: string, material: string): void {
  const name = `trim_materials/${withoutDefaultNamespace(item).replace(':', '/')}`;
  const id = `datapack_patcher:${name}`;
  const modifier: DataObject = {
    function: 'minecraft:set_components',
    components: { 'minecraft:provides_trim_material': material },
  };
  const advancement: DataObject = {
    criteria: {
      obtained: {
        trigger: 'minecraft:inventory_changed',
        conditions: { items: [{ items: item }] },
      },
    },
    rewards: { function: id },
  };
  context.writeJson(`data/datapack_patcher/item_modifier/${name}.json`, modifier);
  context.writeJson(`data/datapack_patcher/advancement/${name}.json`, advancement);
  context.writeText(
    `data/datapack_patcher/function/${name}.mcfunction`,
    [
      `# Items name their trim material since 1.21.5.`,
      `advancement revoke @s only ${id}`,
      ...SLOTS.map(
        (slot) =>
          `execute if items entity @s ${slot} ${item}[!minecraft:provides_trim_material] run item modify entity @s ${slot} ${id}`,
      ),
      '',
    ].join('\n'),
  );
}
