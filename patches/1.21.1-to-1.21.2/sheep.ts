import {
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type PatchContext,
  type ResourceFile,
  visitObjects,
} from '#patch-api';

const SHEEP = 'minecraft:entities/sheep';
/** The loot table for sheep without wool, which the tables of all colors contained. */
const WITHOUT_WOOL = 'datapack_patcher:entities/sheep';
const COLORS = [
  ...['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray'],
  ...['light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'],
];

/**
 * Sheep with wool used the loot table of their color, which contained `entities/sheep`. Now all
 * sheep use `entities/sheep`, which contains the tables of the colors. So a datapack that changes
 * one of them would lose the wool or call the tables in a circle.
 */
export function moveSheepToOneTable(context: PatchContext): void {
  const files = context.resources('loot_table').filter(({ path }) => path.endsWith('.json'));
  const overlays = new Set(
    files
      .filter(({ id }) => id === SHEEP || id.startsWith(`${SHEEP}/`))
      .map(({ path }) => path.slice(0, path.indexOf('data/'))),
  );
  for (const overlay of overlays) {
    moveIn(
      context,
      overlay,
      files.filter(({ path }) => path.startsWith(`${overlay}data/`)),
    );
  }
}

function moveIn(context: PatchContext, overlay: string, files: readonly ResourceFile[]): void {
  const sheep = files.find(({ id }) => id === SHEEP);
  const colors = COLORS.filter((color) => files.some(({ id }) => id === `${SHEEP}/${color}`));
  const content = sheep && context.readJson(sheep.path);
  const original = isObject(content) ? content : undefined;
  if (sheep && !original) return;

  const path = (id: string) => `${overlay}data/${id.replace(':', '/loot_table/')}.json`;
  const wool = {
    rolls: 1,
    entries: [{ type: 'minecraft:alternatives', children: COLORS.map(tableOfColor) }],
  };
  if (colors.length === 0 && original) {
    const isSimple = original.functions === undefined && Array.isArray(original.pools);
    const pools = isSimple ? (original.pools as DataValue[]) : [poolWith(original)];
    const { functions: _, ...rest } = original;
    context.writeJson(sheep!.path, { ...rest, pools: [...pools, wool] });
    context
      .reportAt(sheep!.path)
      .info(
        'Sheep always use this loot table now, even if they have wool. It contains the tables of the colors now, so that sheep still drop their wool.',
      );
    return;
  }

  context.writeJson(path(WITHOUT_WOOL), original ?? MUTTON);
  for (const file of files) {
    const table = context.readJson(file.path);
    if (file === sheep || table === undefined) continue;
    const before = JSON.stringify(table);
    const updated = visitObjects(table, (entry) => {
      const isReference = isSameId(entry.type, 'loot_table') && isSameId(entry.value, SHEEP);
      if (isReference) entry.value = WITHOUT_WOOL;
    });
    if (JSON.stringify(updated) !== before) context.writeJson(file.path, updated);
  }
  const others = {
    type: 'minecraft:entity',
    pools: [poolWith(WITHOUT_WOOL), cloneData(wool)],
  };
  context.writeJson(path(SHEEP), {
    type: 'minecraft:entity',
    pools: [
      {
        rolls: 1,
        entries: [
          {
            type: 'minecraft:alternatives',
            children: [
              ...colors.map(tableOfColor),
              { type: 'minecraft:loot_table', value: others },
            ],
          },
        ],
      },
    ],
  });
  context
    .reportAt(path(`${SHEEP}/${colors[0]!}`))
    .info(
      `All sheep use \`${SHEEP}\` now instead of the table of their color. The datapack now contains a table that chooses the color, and sheep without wool use \`${WITHOUT_WOOL}\`.`,
    );
}

const poolWith = (value: DataValue): DataObject => ({
  rolls: 1,
  entries: [{ type: 'minecraft:loot_table', value }],
});

const tableOfColor = (color: string): DataObject => ({
  type: 'minecraft:loot_table',
  value: `${SHEEP}/${color}`,
  conditions: [
    {
      condition: 'minecraft:entity_properties',
      entity: 'this',
      predicate: { type_specific: { type: 'minecraft:sheep', color, sheared: false } },
    },
  ],
});

/** The table of 1.21.1 for sheep without wool. */
const MUTTON: DataObject = {
  type: 'minecraft:entity',
  pools: [
    {
      rolls: 1,
      entries: [
        {
          type: 'minecraft:item',
          name: 'minecraft:mutton',
          functions: [
            {
              function: 'minecraft:set_count',
              count: { type: 'minecraft:uniform', min: 1, max: 2 },
            },
            {
              function: 'minecraft:furnace_smelt',
              conditions: [
                {
                  condition: 'minecraft:any_of',
                  terms: [
                    {
                      condition: 'minecraft:entity_properties',
                      entity: 'this',
                      predicate: { flags: { is_on_fire: true } },
                    },
                    {
                      condition: 'minecraft:entity_properties',
                      entity: 'direct_attacker',
                      predicate: {
                        equipment: {
                          mainhand: {
                            predicates: {
                              'minecraft:enchantments': [
                                { enchantments: '#minecraft:smelts_loot' },
                              ],
                            },
                          },
                        },
                      },
                    },
                  ],
                },
              ],
            },
            {
              function: 'minecraft:enchanted_count_increase',
              enchantment: 'minecraft:looting',
              count: { type: 'minecraft:uniform', min: 0, max: 1 },
            },
          ],
        },
      ],
    },
  ],
};
