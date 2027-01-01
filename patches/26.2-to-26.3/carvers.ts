import {
  type Change,
  type DataObject,
  isObject,
  isSameId,
  type Reporter,
  renameKey,
  replaceProperties,
  type,
  withNamespace,
} from '#patch-api';

const CONFIGURABLE_TYPES = ['minecraft:cave', 'minecraft:canyon', 'minecraft:nether_cave'];

/** What used to be hard-coded in the two cave carvers. */
const OVERWORLD_CAVE = {
  count: { type: 'minecraft:very_biased_to_bottom', min_inclusive: 0, max_inclusive: 14 },
  thickness: { type: 'minecraft:trapezoid', min: 0, max: 3, plateau: 1 },
  weird_thickness_bias: true,
};
const NETHER_CAVE = {
  count: { type: 'minecraft:very_biased_to_bottom', min_inclusive: 0, max_inclusive: 9 },
  thickness: { type: 'minecraft:trapezoid', min: 0, max: 6, plateau: 2 },
  start_vertical_radius_multiplier: 5,
};

export const carverChange: Change = {
  title: 'The settings of carvers are not in `config`, and include what was hard-coded',
  at: type('ConfiguredCarver'),
  update: (carver, { report }) => convertCarver(carver, report),
  mentions: ['config'],
};

function convertCarver(carver: DataObject, report: Reporter): void {
  const { config } = carver;
  if (typeof carver.type !== 'string' || !isObject(config)) return;
  const id = withNamespace(carver.type);
  if (!CONFIGURABLE_TYPES.includes(id)) return;

  const { replaceable, lava_level, debug_settings: _, ...settings } = config;
  if (id === 'minecraft:canyon') {
    if (isObject(settings.shape)) settings.shape.y_scale = settings.yScale;
    delete settings.yScale;
  } else {
    renameKey(settings, 'yScale', 'room_vertical_radius_multiplier');
    Object.assign(
      settings,
      structuredClone(id === 'minecraft:nether_cave' ? NETHER_CAVE : OVERWORLD_CAVE),
    );
  }
  replaceProperties(carver, [
    ['type', id === 'minecraft:nether_cave' ? 'minecraft:cave' : id],
    ...Object.entries(settings),
  ]);

  if (!isVanillaSetting(replaceable, lava_level)) {
    report.warning(
      'The settings `replaceable` and `lava_level` of carvers were removed. Carvers now carve every block except those in `#minecraft:uncarvable`, and the noise settings determine where lava is placed. Check the result.',
    );
  }
}

function isVanillaSetting(replaceable: DataObject[string], lavaLevel: DataObject[string]): boolean {
  const [tag, height] = [replaceable, isObject(lavaLevel) ? lavaLevel.above_bottom : undefined];
  if (typeof tag !== 'string') return false;
  return (
    (isSameId(tag.slice(1), 'overworld_carver_replaceables') && height === 8) ||
    (isSameId(tag.slice(1), 'nether_carver_replaceables') && height === 10)
  );
}
