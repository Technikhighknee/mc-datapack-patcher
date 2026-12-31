import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  mapEmbeddedData,
  parseStructuredArgument,
  type Reporter,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';

const COMPONENT = 'block_entity_data';

/** Taken from the registry report of the 1.21.8 server. Every type still exists in 1.21.9. */
const BLOCK_ENTITY_TYPES = new Set([
  'banner',
  'barrel',
  'beacon',
  'bed',
  'beehive',
  'bell',
  'blast_furnace',
  'brewing_stand',
  'brushable_block',
  'calibrated_sculk_sensor',
  'campfire',
  'chest',
  'chiseled_bookshelf',
  'command_block',
  'comparator',
  'conduit',
  'crafter',
  'creaking_heart',
  'daylight_detector',
  'decorated_pot',
  'dispenser',
  'dropper',
  'enchanting_table',
  'end_gateway',
  'end_portal',
  'ender_chest',
  'furnace',
  'hanging_sign',
  'hopper',
  'jigsaw',
  'jukebox',
  'lectern',
  'mob_spawner',
  'piston',
  'sculk_catalyst',
  'sculk_sensor',
  'sculk_shrieker',
  'shulker_box',
  'sign',
  'skull',
  'smoker',
  'structure_block',
  'test_block',
  'test_instance_block',
  'trapped_chest',
  'trial_spawner',
  'vault',
]);

/** Checks `{components:{block_entity_data:{...}}}`. */
export function checkComponents(item: DataObject, { report }: { report: Reporter }): void {
  if (!isObject(item.components)) return;
  for (const [name, data] of Object.entries(item.components)) {
    if (isSameId(name, COMPONENT)) checkData(data, report);
  }
}

/** Checks `chest[block_entity_data={...}]`. */
export function checkItemArguments(command: Command, { report }: { report: Reporter }): void {
  for (const argument of command.args.slice(0, command.freeTextStart)) {
    for (const entry of parseStructuredArgument(argument).brackets ?? []) {
      if (!isSameId(entry.key.trim(), COMPONENT)) continue;
      mapEmbeddedData(entry.value, (data) => {
        checkData(data, report);
        return data;
      });
    }
  }
}

function checkData(data: DataValue | undefined, report: Reporter): void {
  if (!isObject(data) || typeof data.id !== 'string') return;
  if (BLOCK_ENTITY_TYPES.has(withoutDefaultNamespace(data.id))) return;
  report.unsupported(
    `"${withNamespace(data.id)}" is not a type of block entity. The game used to ignore this \`block_entity_data\` and now rejects the whole item. Use the correct type, for example \`minecraft:shulker_box\` for all colors, or remove the component.`,
  );
}
