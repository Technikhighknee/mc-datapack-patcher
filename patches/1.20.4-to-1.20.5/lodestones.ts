import {
  type DataObject,
  type DataValue,
  isObject,
  type Operation,
  updateObjects,
} from '#patch-api';
import { stringifySnbt } from './snbt.ts';

const TRACKER = 'minecraft:lodestone_tracker';

/**
 * A lodestone compass can only be compared as a whole now, and nobody knows the position of the
 * lodestone in advance. The data of the player can still be compared in parts.
 */
export const testLodestonesInInventory: Operation = updateObjects({
  title: 'Advancements for any lodestone compass of a dimension test the data of the player',
  in: 'advancements',
  where: { trigger: 'minecraft:inventory_changed' },
  update: (criterion, { report }) => {
    const { conditions } = criterion;
    if (!isObject(conditions) || !Array.isArray(conditions.items)) return;
    const tests: DataValue[] = [];
    for (const item of conditions.items) {
      const components = isObject(item) && isObject(item.components) ? item.components : {};
      const tracker = components[TRACKER];
      const target = isObject(tracker) ? tracker.target : undefined;
      if (!isObject(target) || (target.pos !== undefined && target.dimension !== undefined)) {
        continue;
      }
      const stack: DataObject = {
        id: 'minecraft:compass',
        components: { [TRACKER]: tracker },
      };
      tests.push({
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: { nbt: stringifySnbt({ Inventory: [stack] }) },
      });
      delete components[TRACKER];
      if (Object.keys(components).length === 0) delete (item as DataObject).components;
    }
    if (tests.length === 0) return;
    conditions.player = [...toConditions(conditions.player), ...tests];
    report.info(
      'Items can only be compared with the exact position of a lodestone now. This criterion tests the inventory of the player for a compass of the dimension instead.',
    );
  },
});

function toConditions(player: DataValue | undefined): DataValue[] {
  if (player === undefined) return [];
  if (Array.isArray(player)) return player;
  const isCondition = isObject(player) && player.condition !== undefined;
  return [
    isCondition
      ? player
      : { condition: 'minecraft:entity_properties', entity: 'this', predicate: player },
  ];
}
