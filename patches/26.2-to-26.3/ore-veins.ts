import type { DataObject, DataValue } from '#patch-api';

const MIN_TOGGLE = 0.4;
const ALWAYS = 1000000;

/** The hard-coded copper and iron veins that `ore_veins_enabled` used to add. */
const VEINS = [
  {
    ore_block: 'minecraft:copper_ore',
    raw_ore_block: 'minecraft:raw_copper_block',
    filler_block: 'minecraft:granite',
    toggle: (veinToggle: DataValue): DataValue => veinToggle,
    minY: 0,
    maxY: 50,
  },
  {
    ore_block: 'minecraft:deepslate_iron_ore',
    raw_ore_block: 'minecraft:raw_iron_block',
    filler_block: 'minecraft:tuff',
    toggle: (veinToggle: DataValue): DataValue => ({ type: 'minecraft:negate', input: veinToggle }),
    minY: -60,
    maxY: -8,
  },
];

/**
 * Builds the material rules that replace `ore_veins_enabled`. They have the same structure as the
 * vanilla rules `overworld/copper_ore_vein` and `overworld/iron_ore_vein`, but use the density
 * functions of the given noise router.
 */
export function createOreVeinRules(router: DataObject): DataObject[] {
  const { vein_toggle: toggle = 0, vein_ridged: ridged = 0, vein_gap: gap = 0 } = router;
  return VEINS.map((vein) => ({
    type: 'minecraft:ore_vein',
    ore_block: { id: vein.ore_block },
    raw_ore_block: { id: vein.raw_ore_block },
    filler_block: { id: vein.filler_block },
    raw_ore_chance: 0.02,
    density: densityBetween(vein.minY, vein.maxY, vein.toggle(copy(toggle)), copy(ridged)),
    richness: richnessOf(copy(toggle)),
    filler_gap: subtract(-0.3, copy(gap)),
  }));
}

/** 70% of the blocks inside a vein are replaced, with less dense veins near the height limits. */
function densityBetween(minY: number, maxY: number, toggle: DataValue, ridged: DataValue) {
  const distanceToLimits = {
    type: 'minecraft:min',
    left: subtract(maxY, 'minecraft:y'),
    right: subtract('minecraft:y', minY),
  };
  const fading = add(multiply(clamp(distanceToLimits, 0, 20), 0.01), -0.2);
  const isInsideVein = add(subtract(toggle, MIN_TOGGLE), fading);
  return choose(
    'minecraft:y',
    [minY, maxY],
    choose(ridged, [-ALWAYS, 0], choose(isInsideVein, [0, ALWAYS], 0.7, -1), -1),
    -1,
  );
}

/** Between 10% and 30% of these blocks are ores, depending on the strength of the vein. */
function richnessOf(toggle: DataValue): DataObject {
  return add(clamp({ type: 'minecraft:abs', input: toggle }, MIN_TOGGLE, 0.6), -0.3);
}

function add(left: DataValue, right: DataValue): DataObject {
  return { type: 'minecraft:add', left, right };
}

function subtract(left: DataValue, right: DataValue): DataObject {
  return { type: 'minecraft:sub', left, right };
}

function multiply(left: DataValue, right: DataValue): DataObject {
  return { type: 'minecraft:mul', left, right };
}

function clamp(input: DataValue, min: number, max: number): DataObject {
  return { type: 'minecraft:clamp', input, min, max };
}

function choose(
  input: DataValue,
  [min_inclusive, max_exclusive]: [number, number],
  when_in_range: DataValue,
  when_out_of_range: DataValue,
): DataObject {
  return {
    type: 'minecraft:range_choice',
    input,
    min_inclusive,
    max_exclusive,
    when_in_range,
    when_out_of_range,
  };
}

function copy(value: DataValue): DataValue {
  return structuredClone(value);
}
