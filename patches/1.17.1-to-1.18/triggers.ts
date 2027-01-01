import { addPlayerLocation, type Change, isObject, isSameId, renameKey, type } from '#patch-api';

export const triggerChanges: Change[] = [
  {
    title: 'The trigger `nether_travel` has the same conditions as other triggers of a journey',
    at: type('AdvancementCriterion'),
    update: ({ trigger, conditions }) => {
      if (!isSameId(trigger, 'nether_travel') || !isObject(conditions)) return;
      renameKey(conditions, 'entered', 'start_position');
      const { exited } = conditions;
      if (exited === undefined) return;
      delete conditions.exited;
      addPlayerLocation(conditions, exited);
    },
    mentions: ['nether_travel'],
  },
];
