import {
  asNumber,
  type Change,
  type DataValue,
  isObject,
  type,
  type ValueChange,
} from '#patch-api';

/** Numbers of items, rolls, levels and so on were rounded down. They are rounded to the nearest now. */
function roundDown(value: DataValue): DataValue {
  const number = asNumber(value);
  if (number !== undefined) return Number.isInteger(number) ? value : Math.floor(number);
  if (!isObject(value)) return value;
  for (const key of ['min', 'max', 'n']) {
    const limit = value[key];
    if (limit !== undefined) value[key] = roundDown(limit);
  }
  return value;
}

const rounded: ValueChange = { convert: roundDown };

export const lootNumberChanges: Change[] = [
  {
    title: 'Whole numbers in loot tables are no longer rounded down',
    at: [type('RandomIntGenerator'), type('IntLimiter')],
    replace: roundDown,
    mentions: ['rolls', 'count', 'levels', 'limit'],
  },
  {
    title: 'The duration of stew effects is no longer rounded down',
    at: type('StewEffect'),
    values: { duration: rounded },
  },
  {
    title: 'The time and the scores of conditions are no longer rounded down',
    at: type('TimeCheck'),
    values: { value: rounded },
  },
  {
    title: 'The scores of entities are no longer rounded down',
    at: type('EntityScores'),
    values: {
      scores: {
        convert: (scores) =>
          isObject(scores)
            ? Object.fromEntries(
                Object.entries(scores).map(([name, score]) => [name, roundDown(score ?? 0)]),
              )
            : scores,
      },
    },
  },
];
