import {
  asNumber,
  type Change,
  type Command,
  type CommandLocation,
  cloneData,
  type DataObject,
  isObject,
  mapEmbeddedData,
  parseStructuredArgument,
  renderStructuredArgument,
  replaceProperties,
  splitAtStore,
  type,
  type Usage,
} from '#patch-api';

/** Careers by profession. The game itself uses the first one if the career is unknown. */
const CAREERS = [
  ['farmer', 'fisherman', 'shepherd', 'fletcher'],
  ['librarian', 'cartographer'],
  ['cleric'],
  ['armorer', 'weaponsmith', 'toolsmith'],
  ['butcher', 'leatherworker'],
  ['nitwit'],
];

const PROFESSIONS = ['none', ...CAREERS.flat()];

const LEGACY_FIELDS = ['Profession', 'Career', 'CareerLevel'];

const IDENTIFIER_NOW =
  'The profession of a villager is the identifier `VillagerData.profession` now, e.g. `minecraft:farmer`, and includes the former `Career`. Update this command.';

export const villagerChanges: Change[] = [
  {
    title: '`VillagerData` replaces `Profession`, `Career` and `CareerLevel` of villagers',
    at: [type('Villager'), type('ZombieVillager')],
    update: convertVillager,
    paths: {
      Profession: { advice: IDENTIFIER_NOW },
      Career: { advice: IDENTIFIER_NOW },
      CareerLevel: { path: 'VillagerData.level' },
      Riches: { advice: 'Villagers no longer store `Riches`. Remove this command.' },
      Willing: {
        advice:
          'Villagers no longer store whether they are `Willing` to breed. They need enough food in `Inventory` or `FoodLevel` instead.',
      },
    },
    mentions: [...LEGACY_FIELDS, 'Riches', 'Willing'],
  },
];

function convertVillager(villager: DataObject, usage: Usage): void {
  const { isPartial, isPattern, report } = usage;
  const profession = professionId(villager);
  const level = asNumber(villager.CareerLevel);
  if (isPattern) {
    const careers = CAREERS[asNumber(villager.Profession) ?? -1];
    if (villager.Career === undefined && careers && careers.length > 1) {
      report.unsupported(
        `\`Profession\` was replaced by \`VillagerData\`. This condition matched several professions, so choose one or check each of them: ${careers.map((career) => `\`VillagerData:{profession:"minecraft:${career}"}\``).join(', ')}.`,
      );
      return;
    }
  }
  if (profession === undefined && level === undefined) return;
  const isWhole = !isPartial && !isPattern;
  const data: DataObject = {
    ...(profession !== undefined && { profession }),
    ...(level !== undefined || isWhole ? { level: clampLevel(level ?? 1) } : {}),
    ...(isWhole && { type: 'minecraft:plains' }),
  };
  replaceVillagerData(villager, data);
  // Without experience, a villager without a workstation forgets its profession and its trades.
  const mayForget = data.level === 1 && profession !== 'minecraft:nitwit';
  if (isWhole && mayForget && !usage.isA?.('ZombieVillager')) villager.Xp ??= 1;
}

function professionId({ Profession, Career }: DataObject): string | undefined {
  const profession = asNumber(Profession);
  if (profession === undefined) return undefined;
  const careers = CAREERS[profession] ?? ['none'];
  return `minecraft:${careers[(asNumber(Career) ?? 1) - 1] ?? careers[0]}`;
}

function clampLevel(level: number): number {
  return Math.min(Math.max(level, 1), 5);
}

function replaceVillagerData(villager: DataObject, data: DataObject): void {
  const first = Object.keys(villager).find((key) => LEGACY_FIELDS.includes(key));
  replaceProperties(
    villager,
    Object.entries(villager).flatMap(([key, value]) => {
      if (key === first) return [['VillagerData', data] as const];
      return LEGACY_FIELDS.includes(key) ? [] : [[key, value] as const];
    }),
  );
}

/**
 * `@e[nbt={Profession:3}]` matched several careers. A selector can only exclude more than one, so
 * it excludes all others. Runs before other changes, while the data has its old form.
 */
export function splitProfessions(command: Command): void {
  command.args = command.args.map((argument, index) => {
    if (index >= command.freeTextStart || !/^@[a-z]\[.*Profession/.test(argument)) return argument;
    const selector = parseStructuredArgument(argument);
    selector.brackets = selector.brackets?.flatMap((entry) => {
      const [, negation, data] = /^\s*(!?)\s*([\s\S]*)$/.exec(entry.value)!;
      if (entry.key.trim() !== 'nbt') return [entry];
      let careers: string[] | undefined;
      let isOnly = false;
      const rest = mapEmbeddedData(data!, (value) => {
        if (!isObject(value) || value.Career !== undefined) return value;
        careers = CAREERS[asNumber(value.Profession) ?? -1];
        const { Profession, ...others } = cloneData(value) as DataObject;
        isOnly = Object.keys(others).length === 0;
        return others;
      });
      const isNegated = negation === '!';
      if (!careers || careers.length === 1 || (isNegated && !isOnly)) return [entry];
      const matched = careers;
      const excluded = isNegated
        ? matched
        : PROFESSIONS.filter((profession) => !matched.includes(profession));
      const conditions = excluded.map((profession) => `!${checkProfession(profession)}`);
      if (!isNegated && !isOnly) conditions.unshift(rest);
      return conditions.map((value, position) => ({
        ...entry,
        separator: position === 0 ? entry.separator : ',',
        value,
      }));
    });
    return renderStructuredArgument(selector);
  });
}

function checkProfession(profession: string): string {
  return `{VillagerData:{profession:"minecraft:${profession}"}}`;
}

const VALUE = '#value datapack_patcher';

/** Without `store`, `data get` only shows the value, which can be an identifier. */
export function showProfession({ args }: Command): void {
  const [action, kind, , path] = args;
  if (action !== 'get' || kind !== 'entity') return;
  if (path === 'Profession' || path === 'Career') args.splice(3, 2, 'VillagerData.profession');
}

/**
 * `execute store ... run data get entity @s Profession` stored a number. Now a function finds it,
 * because the profession is text. Runs before other changes.
 */
export function convertProfessionReads(
  command: Command,
  { createFunction }: CommandLocation,
  next?: Command,
): void {
  const parts = splitAtStore(command.args);
  if (!parts || next?.name !== 'data') return;
  const [action, kind, target, path, scale = '1'] = next.args;
  const isRead = action === 'get' && kind === 'entity' && target !== undefined;
  if (!isRead || (path !== 'Profession' && path !== 'Career')) return;
  const numbers = CAREERS.flatMap((careers, number) =>
    careers.map((career, index) => [career, path === 'Career' ? index + 1 : number] as const),
  );
  // Villagers without a profession are new, so they must not be mistaken for farmers (`0`).
  numbers.push(['none', path === 'Career' ? 0 : -1]);
  const call = createFunction([
    'scoreboard objectives add datapack_patcher dummy',
    ...numbers.map(([profession, number]) => {
      const test = `as ${target} if entity @s[nbt=${checkProfession(profession)}]`;
      const value = Math.floor(number * Number(scale));
      return `execute ${parts.storing.join(' ')} ${test} run scoreboard players set ${VALUE} ${value}`;
    }),
  ]);
  if (parts.before.length === 0) {
    command.name = 'function';
    command.args = [call];
  } else command.args = [...parts.before, 'run', 'function', call];
  next.name = '';
  next.args = [];
}
