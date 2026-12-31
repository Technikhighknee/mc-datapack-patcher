import {
  customOperation,
  type DataObject,
  isObject,
  isSameId,
  type Operation,
  reportCommands,
  updateCommandData,
  updateCommands,
  updateObjects,
} from '#patch-api';

/** The clock of the previous global day time. Other dimensions may use a different one by default. */
const CLOCK = 'minecraft:overworld';

/** The named times used to be fixed values. Now they move the clock forward to a time marker. */
const NAMED_TIMES: Record<string, string> = {
  day: '1000',
  noon: '6000',
  night: '13000',
  midnight: '18000',
};

export const migrateTimeCommands: Operation[] = [
  reportCommands({
    pattern: /\b(?:store result\b.*\brun|return run)\s+time\s+(?:add\b|set\s+\d{5,})/,
    message:
      'The result of `/time add` and `/time set` is now the total number of ticks of the clock instead of the time of the day. Use `/time query` if you need the time of the day.',
    severity: 'warning',
  }),
  updateCommands({
    title: 'Select the overworld clock in `/time`, and replace named times and removed queries',
    commands: 'time',
    update: (command) => {
      const [action, value] = command.args;
      if (value === undefined) return;
      if (action === 'set') {
        command.args = ['of', CLOCK, 'set', NAMED_TIMES[value] ?? value];
      } else if (action === 'add') {
        command.args = ['of', CLOCK, 'add', value];
      } else if (action === 'query' && value === 'daytime') {
        command.args = ['of', CLOCK, 'query', 'minecraft:day'];
      } else if (action === 'query' && value === 'day') {
        command.args = ['of', CLOCK, 'query', 'minecraft:day', 'repetition'];
      }
    },
  }),
];

/** The markers that commands, sleeping players and village sieges look up in `minecraft:day`. */
const DAY_MARKERS: DataObject = {
  'minecraft:day': { ticks: 1000, show_in_commands: true },
  'minecraft:noon': { ticks: 6000, show_in_commands: true },
  'minecraft:night': { ticks: 13000, show_in_commands: true },
  'minecraft:midnight': { ticks: 18000, show_in_commands: true },
  'minecraft:roll_village_siege': 18000,
  'minecraft:wake_up_from_sleep': 0,
};

export const addClocks: Operation[] = [
  customOperation('Add the required `clock` to timelines', (context) => {
    for (const file of context.resources('timeline')) {
      const timeline = context.readJson(file.path);
      if (!isObject(timeline)) continue;
      timeline.clock ??= CLOCK;
      if (file.id === 'minecraft:day') timeline.time_markers ??= DAY_MARKERS;
      context.writeJson(file.path, timeline);
    }
  }),
  updateObjects({
    title: 'Add the required `clock` to the predicate `time_check`',
    in: undefined,
    update: addClockToTimeCheck,
  }),
  updateCommandData({
    title: 'Add the required `clock` to inline `time_check` predicates',
    update: addClockToTimeCheck,
  }),
  updateObjects({
    title: 'Replace the test environment `time_of_day` with `clock_time`',
    in: 'test_environment',
    where: { type: 'minecraft:time_of_day' },
    update: (environment) => {
      environment.type = 'minecraft:clock_time';
      environment.clock = CLOCK;
    },
  }),
];

function addClockToTimeCheck(predicate: DataObject): void {
  if (isSameId(predicate.condition, 'time_check')) predicate.clock ??= CLOCK;
}
