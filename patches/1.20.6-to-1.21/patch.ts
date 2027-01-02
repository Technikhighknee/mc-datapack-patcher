import {
  applyChanges,
  customOperation,
  type DataValue,
  definePatch,
  isObject,
  isSameId,
  reference,
  renameDirectories,
  reportRemovedFeatureFlag,
  updateCommands,
  updateJson,
} from '#patch-api';
import { ATTRIBUTE_CHANGES, convertAttributeCommand } from './attributes.ts';
import { LOOT_CHANGES } from './loot.ts';
import { convertPowerCommands } from './projectile-power.ts';
import { PROJECTILE_CHANGES } from './projectiles.ts';

export default definePatch({
  summary:
    'Renames legacy plural directories, replaces attribute modifier UUIDs with identifiers, and adapts loot and predicates to data-driven enchantments.',
  packFormat: { from: 41, to: 48 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/36b2b78bc395c27a36ac37b2387429122896c69be0d344685c03f3d8e6ddc263.json',
    },
    {
      title: 'Technical changelog of the 1.21 snapshots (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.21',
    },
  ],
  limitations: [
    'The new `campfire` damage type was split from `in_fire`. Damage type tags are adapted. Datapacks that detect campfire damage in another way are not.',
    'Attribute modifier UUIDs that contain function macros are used as identifiers as they are. Another notation of the same UUID no longer refers to the same modifier.',
    'Projectiles now accelerate in the direction in which they move. Commands that change `power` turn them at once and no longer gradually. Commands that read `power` or only change one of its numbers are reported.',
  ],
  operations: [
    renameDirectories({
      structures: 'structure',
      advancements: 'advancement',
      recipes: 'recipe',
      loot_tables: 'loot_table',
      predicates: 'predicate',
      item_modifiers: 'item_modifier',
      functions: 'function',
      'tags/functions': 'tags/function',
      'tags/items': 'tags/item',
      'tags/blocks': 'tags/block',
      'tags/entity_types': 'tags/entity_type',
      'tags/fluids': 'tags/fluid',
      'tags/game_events': 'tags/game_event',
    }),

    updateCommands({
      title: 'Replace the UUID and name in `/attribute ... modifier` with an identifier',
      commands: 'attribute',
      update: convertAttributeCommand,
    }),
    customOperation(
      'Give existing projectiles the length and the direction of their former `power`',
      convertPowerCommands,
    ),
    applyChanges([
      {
        title: 'The sounds of ominous trial spawners have new names',
        at: reference('sound_event'),
        rename: {
          'block.trial_spawner.ambient_charged': 'block.trial_spawner.ambient_ominous',
          'block.trial_spawner.charge_activate': 'block.trial_spawner.ominous_activate',
        },
      },
      ...ATTRIBUTE_CHANGES,
      ...LOOT_CHANGES,
      ...PROJECTILE_CHANGES,
    ]),
    updateJson({
      title: 'Damage type tags with `in_fire` also contain the new type `campfire`',
      in: 'tags/damage_type',
      update: addCampfire,
    }),
    reportRemovedFeatureFlag('update_1_21'),
  ],
});

/** Campfires used to cause the damage `in_fire`. */
function addCampfire(tag: DataValue): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  const ids = tag.values.map((entry) => (isObject(entry) ? entry.id : entry));
  const contains = (id: string) => ids.some((entry) => isSameId(entry, id));
  if (contains('in_fire') && !contains('campfire')) tag.values.push('minecraft:campfire');
}
