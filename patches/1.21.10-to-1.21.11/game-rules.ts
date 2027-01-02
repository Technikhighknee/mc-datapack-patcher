import {
  asNumber,
  type Command,
  type CommandLocation,
  customOperation,
  type DataObject,
  type DataValue,
  isObject,
  type Reporter,
  updateCommands,
  updateObjects,
  withoutDefaultNamespace,
} from '#patch-api';

/** Every renamed game rule, from the command reports of both servers and the patch notes. */
const RENAMED_RULES: Record<string, string> = {
  allowEnteringNetherUsingPortals: 'allow_entering_nether_using_portals',
  announceAdvancements: 'show_advancement_messages',
  blockExplosionDropDecay: 'block_explosion_drop_decay',
  commandBlockOutput: 'command_block_output',
  commandBlocksEnabled: 'command_blocks_work',
  commandModificationBlockLimit: 'max_block_modifications',
  disableElytraMovementCheck: 'elytra_movement_check',
  disablePlayerMovementCheck: 'player_movement_check',
  disableRaids: 'raids',
  doDaylightCycle: 'advance_time',
  doEntityDrops: 'entity_drops',
  doImmediateRespawn: 'immediate_respawn',
  doInsomnia: 'spawn_phantoms',
  doLimitedCrafting: 'limited_crafting',
  doMobLoot: 'mob_drops',
  doMobSpawning: 'spawn_mobs',
  doPatrolSpawning: 'spawn_patrols',
  doTileDrops: 'block_drops',
  doTraderSpawning: 'spawn_wandering_traders',
  doVinesSpread: 'spread_vines',
  doWardenSpawning: 'spawn_wardens',
  doWeatherCycle: 'advance_weather',
  drowningDamage: 'drowning_damage',
  enderPearlsVanishOnDeath: 'ender_pearls_vanish_on_death',
  fallDamage: 'fall_damage',
  fireDamage: 'fire_damage',
  forgiveDeadPlayers: 'forgive_dead_players',
  freezeDamage: 'freeze_damage',
  globalSoundEvents: 'global_sound_events',
  keepInventory: 'keep_inventory',
  lavaSourceConversion: 'lava_source_conversion',
  locatorBar: 'locator_bar',
  logAdminCommands: 'log_admin_commands',
  maxCommandChainLength: 'max_command_sequence_length',
  maxCommandForkCount: 'max_command_forks',
  maxEntityCramming: 'max_entity_cramming',
  minecartMaxSpeed: 'max_minecart_speed',
  mobExplosionDropDecay: 'mob_explosion_drop_decay',
  mobGriefing: 'mob_griefing',
  naturalRegeneration: 'natural_health_regeneration',
  playersNetherPortalCreativeDelay: 'players_nether_portal_creative_delay',
  playersNetherPortalDefaultDelay: 'players_nether_portal_default_delay',
  playersSleepingPercentage: 'players_sleeping_percentage',
  projectilesCanBreakBlocks: 'projectiles_can_break_blocks',
  randomTickSpeed: 'random_tick_speed',
  reducedDebugInfo: 'reduced_debug_info',
  sendCommandFeedback: 'send_command_feedback',
  showDeathMessages: 'show_death_messages',
  snowAccumulationHeight: 'max_snow_accumulation_height',
  spawnMonsters: 'spawn_monsters',
  spawnRadius: 'respawn_radius',
  spawnerBlocksEnabled: 'spawner_blocks_work',
  spectatorsGenerateChunks: 'spectators_generate_chunks',
  tntExplodes: 'tnt_explodes',
  tntExplosionDropDecay: 'tnt_explosion_drop_decay',
  universalAnger: 'universal_anger',
  waterSourceConversion: 'water_source_conversion',
};

const INVERTED_RULES = ['disableElytraMovementCheck', 'disablePlayerMovementCheck', 'disableRaids'];

/** Rules that accepted any integer and are limited now. Values outside are rejected. */
const LIMITS: Record<string, { min: number; max?: number }> = {
  max_block_modifications: { min: 1 },
  max_command_forks: { min: 0 },
  max_command_sequence_length: { min: 0 },
  max_entity_cramming: { min: 0 },
  max_snow_accumulation_height: { min: 0, max: 8 },
  players_nether_portal_creative_delay: { min: 0 },
  players_nether_portal_default_delay: { min: 0 },
  players_sleeping_percentage: { min: 0 },
  random_tick_speed: { min: 0 },
  respawn_radius: { min: 0 },
};

const FIRE_RADIUS = 'fire_spread_radius_around_player';
/** The replaced rules by value. 128 blocks is both the previous distance and the new default. */
const FIRE_RULES: Record<string, { true: number; false: number }> = {
  doFireTick: { true: 128, false: 0 },
  allowFireTicksAwayFromPlayer: { true: -1, false: 128 },
};

type RuleValue = boolean | number;

interface ConvertedRule {
  name: string;
  value: RuleValue;
}

/** Converts a rule with a known value. Returns undefined for rules that did not change. */
function convertRule(rule: string, value: RuleValue, report: Reporter): ConvertedRule | undefined {
  const fire = FIRE_RULES[rule];
  if (fire) return { name: FIRE_RADIUS, value: value === true ? fire.true : fire.false };
  const name = RENAMED_RULES[rule];
  if (!name) return undefined;
  if (typeof value === 'boolean') {
    return { name, value: INVERTED_RULES.includes(rule) ? !value : value };
  }
  const { min = -Infinity, max = Infinity } = LIMITS[name] ?? {};
  const limited = Math.min(Math.max(value, min), max);
  if (limited !== value) {
    report.warning(
      `The game rule \`${name}\` no longer accepts ${value}. The nearest allowed value ${limited} is used instead.`,
    );
  }
  return { name, value: limited };
}

function parseValue(text: string): RuleValue | undefined {
  if (text === 'true' || text === 'false') return text === 'true';
  return /^-?\d+$/.test(text) ? Number(text) : undefined;
}

/** Where the generated functions keep the value of a rule. */
const STORAGE = 'datapack_patcher:game_rules';

/** Returns what the old rule returned, or sets the new rule to what the macro wants. */
function runFunctionInstead(
  command: Command,
  name: string,
  values: { true: RuleValue; false: RuleValue },
  { createFunction }: CommandLocation,
): void {
  const [rule, text] = command.args;
  const lines =
    text === undefined
      ? [
          `# Returns what \`gamerule ${rule}\` returned until 1.21.10.`,
          `execute store result storage ${STORAGE} value int 1 run gamerule ${name}`,
          `execute if data storage ${STORAGE} {value:${Number(values.false)}} run return 0`,
          'return 1',
        ]
      : [
          `# Does what \`gamerule ${rule}\` did until 1.21.10.`,
          `data modify storage ${STORAGE} value set value ${text}`,
          `execute if data storage ${STORAGE} {value:true} run return run gamerule ${name} ${values.true}`,
          `execute if data storage ${STORAGE} {value:false} run return run gamerule ${name} ${values.false}`,
        ];
  command.name = 'function';
  command.args = createFunction(lines).split(' ');
}

/** `gamerule <rule> [<value>]` */
function convertCommand(command: Command, location: CommandLocation): void {
  const { args } = command;
  const { report } = location;
  const [rule, text] = args;
  if (rule === undefined) return;
  if (rule.includes('$(')) {
    report.unsupported(
      'The names of all game rules changed to snake case, for example `keepInventory` to `keep_inventory`. Pass the new names to this macro.',
    );
    return;
  }
  const value = text === undefined ? undefined : parseValue(text);
  if (value !== undefined) {
    const converted = convertRule(rule, value, report);
    if (converted) args.splice(0, 2, converted.name, String(converted.value));
    return;
  }
  const fire = FIRE_RULES[rule];
  if (fire) {
    runFunctionInstead(command, FIRE_RADIUS, fire, location);
    return;
  }
  const name = RENAMED_RULES[rule];
  if (!name) return;
  if (INVERTED_RULES.includes(rule)) {
    runFunctionInstead(command, name, { true: false, false: true }, location);
    return;
  }
  args[0] = name;
}

export const migrateGameRuleCommands = customOperation(
  'Rename game rules, invert `disable...` rules, and merge the rules for fire spread',
  (context) => {
    const usedRules = new Set<string>();
    updateCommands({
      title: 'Find the used rules for fire spread',
      commands: 'gamerule',
      update: ({ args }) => {
        if (args[0]) usedRules.add(args[0]);
      },
    }).apply(context);
    const usesBothFireRules = Object.keys(FIRE_RULES).every((rule) => usedRules.has(rule));

    updateCommands({
      title: 'Convert the rules',
      commands: 'gamerule',
      update: (command, location) => {
        if (usesBothFireRules && FIRE_RULES[command.args[0] ?? '']) {
          location.report.warning(
            `The game rules \`doFireTick\` and \`allowFireTicksAwayFromPlayer\` were merged into \`${FIRE_RADIUS}\`. This datapack uses both, so check that the last value that is set is the one you want.`,
          );
        }
        convertCommand(command, location);
      },
    }).apply(context);
  },
);

/** `bool_rules` and `int_rules` were lists of `{rule, value}`. `rules` is a map. */
export const migrateGameRuleEnvironments = updateObjects({
  title: 'Convert the test environment `game_rules` to a map of rules',
  in: 'test_environment',
  where: { type: 'minecraft:game_rules' },
  update: (environment, { report }) => {
    const rules: DataObject = {};
    for (const list of [environment.bool_rules, environment.int_rules]) {
      for (const entry of Array.isArray(list) ? list : []) addRule(rules, entry, report);
    }
    delete environment.bool_rules;
    delete environment.int_rules;
    environment.rules = rules;
  },
});

function addRule(rules: DataObject, entry: DataValue, report: Reporter): void {
  if (!isObject(entry) || typeof entry.rule !== 'string') return;
  const value = typeof entry.value === 'boolean' ? entry.value : asNumber(entry.value);
  const rule = withoutDefaultNamespace(entry.rule);
  const converted = value === undefined ? undefined : convertRule(rule, value, report);
  const name = `minecraft:${converted?.name ?? rule}`;
  rules[name] = converted?.value ?? entry.value;
}
