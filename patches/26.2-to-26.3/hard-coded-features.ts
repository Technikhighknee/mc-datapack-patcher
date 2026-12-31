import type { DataObject, DataValue } from '#patch-api';

/**
 * Features whose behavior was written in code are now assembled from configurable features. These
 * functions build the same structure as the vanilla features and placed features of 26.3.
 */

/** A feature and the placement that used to be part of its code. */
export interface PlacedFeature {
  feature: DataObject;
  placement: DataValue[];
}

const AIR = inTag('minecraft:air');
const WATER = isBlock('minecraft:water');
const BASALT = { id: 'minecraft:basalt', properties: { axis: 'y' } };
const NETHER_WART_BLOCK = { id: 'minecraft:nether_wart_block' };
const NETHER_CEILING = ['minecraft:netherrack', 'minecraft:nether_wart_block'];
const TWISTING_VINES_GROUND = [
  'minecraft:netherrack',
  'minecraft:warped_nylium',
  'minecraft:warped_wart_block',
];
const CORALS = ['tube', 'brain', 'bubble', 'fire', 'horn'];
const HORIZONTAL_OFFSETS = [
  { x: 1, z: 0 },
  { x: -1, z: 0 },
  { x: 0, z: 1 },
  { x: 0, z: -1 },
];

export function kelp(): PlacedFeature {
  return placed(
    growingColumn('up', uniform(0, 9), 'minecraft:kelp_plant', 'minecraft:kelp', uniform(20, 23), {
      type: 'minecraft:all_of',
      predicates: [WATER, isBlock('minecraft:water', [0, 1, 0])],
    }),
    [
      oceanFloor(),
      onlyIf(
        WATER,
        isBlock('minecraft:water', [0, 1, 0]),
        hasGround(),
        not(inTag('minecraft:cannot_support_kelp', [0, -1, 0])),
      ),
    ],
  );
}

/** `tallProbability` is the chance of tall seagrass between 0 and 1. */
export function seagrass(tallProbability: number): PlacedFeature {
  const precision = Number.isInteger(tallProbability * 100) ? 100 : 10000;
  const tallWeight = Math.round(tallProbability * precision);
  const options = [
    {
      data: placedFeature(
        simpleBlock({ id: 'minecraft:tall_seagrass', properties: { half: 'lower' } }),
        [onlyIf(isBlock('minecraft:water', [0, 1, 0]))],
      ),
      weight: tallWeight,
    },
    {
      data: placedFeature(simpleBlock({ id: 'minecraft:seagrass' })),
      weight: precision - tallWeight,
    },
  ];
  return placed(
    {
      type: 'minecraft:weighted_random_selector',
      features: options.filter(({ weight }) => weight > 0),
    },
    [offset(trapezoid(7), 0), oceanFloor(), onlyIf(WATER)],
  );
}

export function seaPickle(count: DataValue): PlacedFeature {
  return placed(
    simpleBlock({
      type: 'minecraft:randomized_int',
      property: 'pickles',
      source: { id: 'minecraft:sea_pickle', properties: { pickles: '1', waterlogged: 'true' } },
      values: uniform(1, 4),
    }),
    [repeat(count), offset(trapezoid(7), 0), oceanFloor(), onlyIf(WATER)],
  );
}

export function netherForestVegetation(
  provider: DataValue,
  spreadWidth: number,
  spreadHeight: number,
): PlacedFeature {
  return placed(simpleBlock(provider), [
    onlyIf(inTag('minecraft:nylium', [0, -1, 0])),
    repeat(spreadWidth * spreadWidth),
    offset(trapezoid(spreadWidth - 1), trapezoid(spreadHeight - 1)),
    onlyIf(AIR),
  ]);
}

export function twistingVines(
  spreadWidth: number,
  spreadHeight: number,
  maxHeight: number,
): PlacedFeature {
  const isPossible = onlyIf(AIR, isBlock(TWISTING_VINES_GROUND, [0, -1, 0]));
  return placed(
    growingColumn(
      'up',
      vineLength(uniform(0, maxHeight - 1), uniform(1, 2 * maxHeight - 1), 0),
      'minecraft:twisting_vines_plant',
      'minecraft:twisting_vines',
      uniform(17, 25),
      AIR,
    ),
    [
      isPossible,
      repeat(spreadWidth * spreadWidth),
      offset(uniform(-spreadWidth, spreadWidth), uniform(-spreadHeight, spreadHeight)),
      offset(0, -1),
      {
        type: 'minecraft:environment_scan',
        direction_of_search: 'down',
        max_steps: 32,
        target_condition: not(AIR),
      },
      offset(0, 1),
      isPossible,
    ],
  );
}

export function weepingVines(): PlacedFeature {
  const isBelowCeiling = onlyIf(AIR, isBlock(NETHER_CEILING, [0, 1, 0]));
  const heightOffset = { type: 'minecraft:trapezoid', min: -4, max: 1, plateau: 3 };
  const roots = {
    type: 'minecraft:random_neighbor_spread',
    accepted_neighbors: NETHER_CEILING,
    attempts: 200,
    block: NETHER_WART_BLOCK,
    can_replace: AIR,
    xz_offset: trapezoid(5),
    y_offset: heightOffset,
  };
  const vines = growingColumn(
    'down',
    vineLength(uniform(1, 8), uniform(2, 17), 1),
    'minecraft:weeping_vines_plant',
    'minecraft:weeping_vines',
    uniform(17, 25),
    AIR,
  );
  return placed(
    overlay(
      placedFeature(roots),
      placedFeature(vines, [repeat(100), offset(trapezoid(7), heightOffset), isBelowCeiling]),
    ),
    [isBelowCeiling],
  );
}

export function glowstoneBlob(): PlacedFeature {
  return placed(
    {
      type: 'minecraft:random_neighbor_spread',
      accepted_neighbors: 'minecraft:glowstone',
      attempts: 1500,
      block: { id: 'minecraft:glowstone' },
      can_replace: AIR,
      xz_offset: trapezoid(7),
      y_offset: uniform(-11, 0),
    },
    [
      onlyIf(
        AIR,
        isBlock(['minecraft:netherrack', 'minecraft:basalt', 'minecraft:blackstone'], [0, 1, 0]),
      ),
    ],
  );
}

export function basaltPillar(): PlacedFeature {
  const base = {
    type: 'minecraft:projected_random_patchy_square',
    block: {
      type: 'minecraft:rule_based',
      // biome-ignore lint/suspicious/noThenProperty: the game defines this name
      rules: [{ if_true: not(inTag('minecraft:air', [0, -1, 0])), then: BASALT }],
    },
    max_projection_height: 3,
    project_through: AIR,
    size: 3,
  };
  const cap = overlay(
    placedFeature(base, [offset(0, -1)]),
    ...HORIZONTAL_OFFSETS.map(({ x, z }) =>
      placedFeature(simpleBlock(BASALT), [
        { type: 'minecraft:rarity_filter', chance: 2 },
        { type: 'minecraft:offset', x, y: 0, z },
      ]),
    ),
  );
  const pillar = {
    type: 'minecraft:single_block_pillar',
    block: BASALT,
    can_replace: AIR,
    direction: 'down',
  };
  return placed(
    overlay(
      placedFeature({ ...pillar, cap_feature: placedFeature(cap) }),
      ...HORIZONTAL_OFFSETS.map(({ x, z }) =>
        placedFeature({ ...pillar, chance_to_continue: 0.9 }, [
          { type: 'minecraft:offset', x, y: 0, z },
        ]),
      ),
    ),
    [onlyIf(AIR, not(inTag('minecraft:air', [0, 1, 0])))],
  );
}

export function basaltColumns(reach: DataValue, height: DataValue): DataObject {
  const cluster = (count: number, clusterReach: number) =>
    placedFeature({
      type: 'minecraft:stepped_column_cluster',
      block: BASALT,
      can_replace: {
        type: 'minecraft:any_of',
        predicates: [
          AIR,
          {
            type: 'minecraft:all_of',
            predicates: [
              isBlock('minecraft:lava'),
              {
                type: 'minecraft:height_range',
                min_inclusive: { above_bottom: 0 },
                max_inclusive: { relative_to_sea_level: 0 },
              },
            ],
          },
        ],
      },
      cannot_place_on: '#minecraft:cannot_place_basalt_pillar_on',
      cluster_reach: clusterReach,
      column_count: count,
      column_reach: reach,
      continue_through: isBlock('minecraft:basalt'),
      height,
    });
  return {
    type: 'minecraft:weighted_random_selector',
    features: [
      { data: cluster(50, 5), weight: 9 },
      { data: cluster(15, 8), weight: 1 },
    ],
  };
}

/** Coral trees and claws only define the shape, so every kind of coral needs its own feature. */
export function coralShape(type: 'minecraft:coral_tree' | 'minecraft:coral_claw'): DataObject {
  return anyCoral((coral) => placedFeature({ type, feature: placedFeature(coral, [inWater()]) }));
}

export function coralMushroom(): DataObject {
  const size = uniform(3, 5);
  return anyCoral((coral) =>
    placedFeature(coral, [
      offset(0, uniform(-3, -1)),
      {
        type: 'minecraft:cuboid',
        include_edges: false,
        include_interior: false,
        xz_size: size,
        y_size: size,
      },
      { type: 'minecraft:random_chance', chance: 0.9 },
      inWater(),
    ]),
  );
}

export function desertWell(): PlacedFeature {
  const suspiciousSand = (y: number) =>
    placedFeature(
      template('minecraft:desert_well/suspicious_sand', {
        processors: [
          {
            processor_type: 'minecraft:rule',
            rules: [
              {
                input_predicate: {
                  predicate_type: 'minecraft:block_match',
                  block: 'minecraft:suspicious_sand',
                },
                location_predicate: { predicate_type: 'minecraft:always_true' },
                output_state: { id: 'minecraft:suspicious_sand' },
                block_entity_modifier: {
                  type: 'minecraft:append_loot',
                  loot_table: 'minecraft:archaeology/desert_well',
                },
              },
            ],
          },
        ],
      }),
      [
        {
          type: 'minecraft:randomly_selected',
          placements: [{ x: 0, z: 0 }, ...HORIZONTAL_OFFSETS].map(({ x, z }) => ({
            type: 'minecraft:offset',
            x,
            y,
            z,
          })),
        },
      ],
    );
  return placed(
    overlay(
      placedFeature(template('minecraft:desert_well/well'), [offset(0, -2)]),
      suspiciousSand(-1),
      suspiciousSand(-2),
    ),
    [
      offset(0, -1),
      onlyIf(isBlock('minecraft:sand'), {
        type: 'minecraft:volume_match',
        match: not(AIR),
        min: [-2, -2, -2],
        max: [2, -1, 2],
      }),
    ],
  );
}

/** Adds the catalyst and the shriekers that `sculk_patch` used to place itself. */
export function sculkPatch(
  patch: DataObject,
  catalystChance: DataValue,
  extraRareGrowths: DataValue,
): DataObject {
  const catalyst = placedFeature(
    simpleBlock({ id: 'minecraft:sculk_catalyst', properties: { bloom: 'false' } }),
    [{ type: 'minecraft:random_chance', chance: catalystChance }, onlyIf(hasGround())],
  );
  const spread = uniform(-2, 2);
  const shriekers = placedFeature(
    simpleBlock({
      id: 'minecraft:sculk_shrieker',
      properties: { can_summon: 'true', shrieking: 'false', waterlogged: 'false' },
    }),
    [repeat(extraRareGrowths), offset(spread, spread), onlyIf(AIR, hasGround())],
  );
  return copyOf({
    type: 'minecraft:sequence',
    features: [placedFeature(patch), placedFeature(overlay(catalyst, shriekers))],
  });
}

function placed(feature: DataObject, placement: DataValue[]): PlacedFeature {
  return { feature: copyOf(feature), placement: copyOf(placement) };
}

/** The parts are shared constants, but every file needs values that can be modified. */
function copyOf<T extends DataValue>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function placedFeature(feature: DataValue, placement: DataValue[] = []): DataObject {
  return { feature, placement };
}

function overlay(...features: DataObject[]): DataObject {
  return { type: 'minecraft:overlay', features };
}

function anyCoral(createFeature: (coral: string) => DataObject): DataObject {
  return copyOf({
    type: 'minecraft:simple_random_selector',
    features: CORALS.map((color) => createFeature(`minecraft:coral/${color}_block`)),
  });
}

function template(id: string, processors?: DataObject): DataObject {
  return {
    type: 'minecraft:template',
    templates: [{ data: { id }, weight: 1 }],
    ...(processors && { processors }),
  };
}

function simpleBlock(provider: DataValue): DataObject {
  return { type: 'minecraft:simple_block', to_place: provider };
}

function growingColumn(
  direction: string,
  length: DataObject,
  body: string,
  head: string,
  headAge: DataObject,
  allowedPlacement: DataObject,
): DataObject {
  return {
    type: 'minecraft:block_column',
    direction,
    allowed_placement: allowedPlacement,
    prioritize_tip: true,
    layers: [
      { height: length, provider: { id: body } },
      {
        height: 1,
        provider: {
          type: 'minecraft:randomized_int',
          property: 'age',
          source: { id: head, properties: { age: '0' } },
          values: headAge,
        },
      },
    ],
  };
}

function vineLength(common: DataValue, long: DataValue, short: DataValue): DataObject {
  return {
    type: 'minecraft:weighted_list',
    distribution: [
      { data: common, weight: 10 },
      { data: long, weight: 2 },
      { data: short, weight: 3 },
    ],
  };
}

function repeat(count: DataValue): DataObject {
  return { type: 'minecraft:count', count };
}

function offset(xz: DataValue, y: DataValue): DataObject {
  return { type: 'minecraft:offset', x: xz, y, z: xz };
}

function oceanFloor(): DataObject {
  return { type: 'minecraft:heightmap', heightmap: 'OCEAN_FLOOR' };
}

function onlyIf(...predicates: DataObject[]): DataObject {
  const [first] = predicates;
  return {
    type: 'minecraft:block_predicate_filter',
    predicate: predicates.length === 1 ? first : { type: 'minecraft:all_of', predicates },
  };
}

function inWater(): DataObject {
  return onlyIf(
    { type: 'minecraft:any_of', predicates: [WATER, inTag('minecraft:corals')] },
    isBlock('minecraft:water', [0, 1, 0]),
  );
}

function hasGround(): DataObject {
  return { type: 'minecraft:has_sturdy_face', direction: 'up', offset: [0, -1, 0] };
}

function isBlock(blocks: string | string[], position?: number[]): DataObject {
  return { type: 'minecraft:matching_blocks', blocks, ...(position && { offset: position }) };
}

function inTag(tag: string, position?: number[]): DataObject {
  return { type: 'minecraft:matching_block_tag', tag, ...(position && { offset: position }) };
}

function not(predicate: DataObject): DataObject {
  return { type: 'minecraft:not', predicate };
}

function uniform(min: number, max: number): DataObject {
  return { type: 'minecraft:uniform', min_inclusive: min, max_inclusive: max };
}

function trapezoid(reach: number): DataObject {
  return { type: 'minecraft:trapezoid', min: -reach, max: reach, plateau: 0 };
}
