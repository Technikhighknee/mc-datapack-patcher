import {
  asNumber,
  type Command,
  type DataObject,
  isSameId,
  mapEmbeddedData,
  parseStructuredArgument,
  type Reporter,
  renderStructuredArgument,
  replaceProperties,
  visitObjects,
  withoutDefaultNamespace,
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

const LEGACY_FIELDS = ['Profession', 'Career', 'CareerLevel'];

export function convertVillagers(command: Command, { report }: { report: Reporter }): void {
  const name = withoutDefaultNamespace(command.name);
  command.args = command.args.map((argument, index) => {
    if (index >= command.freeTextStart) return argument;
    if (argument.startsWith('@')) return convertSelector(argument, report);
    return mapEmbeddedData(argument, (value) =>
      visitObjects(value, (compound) => {
        if (name === 'data') return convertFields(compound);
        const id = compound === value && name === 'summon' ? command.args[0] : compound.id;
        convertEntity(compound, isSameId(id, 'zombie_villager'));
      }),
    );
  });
}

/** Changes the profession like the game does when it upgrades a world. */
function convertFields(compound: DataObject): void {
  const profession = professionId(compound);
  if (!profession) return;
  const level = asNumber(compound.CareerLevel);
  replaceVillagerData(compound, {
    profession,
    ...(level === undefined ? {} : { level: clampLevel(level) }),
  });
}

function convertEntity(compound: DataObject, isZombie: boolean): void {
  const profession = professionId(compound);
  if (!profession) return;
  const level = clampLevel(asNumber(compound.CareerLevel) ?? 1);
  replaceVillagerData(compound, { profession, level, type: 'minecraft:plains' });
  // Without experience, a villager without a workstation forgets its profession and its trades.
  const mayForget = level === 1 && profession !== 'minecraft:nitwit' && !isZombie;
  if (mayForget && compound.Xp === undefined) compound.Xp = 1;
}

/** A selector must not match other careers, so an unknown career cannot be replaced. */
export function convertMatchedVillager(
  compound: DataObject,
  isZombie: boolean,
  report: Reporter,
): void {
  const careers = CAREERS[asNumber(compound.Profession) ?? -1];
  if (compound.Career === undefined && !isZombie && careers && careers.length > 1) {
    report.unsupported(
      `\`Profession\` was replaced by \`VillagerData\`. This condition matched several professions, so choose one or check each of them: ${careers.map((career) => `\`VillagerData:{profession:"minecraft:${career}"}\``).join(', ')}.`,
    );
    return;
  }
  convertFields(compound);
}

function convertSelector(argument: string, report: Reporter): string {
  const selector = parseStructuredArgument(argument);
  const isZombie = (selector.brackets ?? []).some(
    ({ key, value }) => key.trim() === 'type' && isSameId(value.trim(), 'zombie_villager'),
  );
  for (const entry of selector.brackets ?? []) {
    if (entry.key.trim() !== 'nbt') continue;
    const [, negation, data] = /^(!?)([\s\S]*)$/.exec(entry.value)!;
    entry.value =
      negation +
      mapEmbeddedData(data!, (value) =>
        visitObjects(value, (compound) => convertMatchedVillager(compound, isZombie, report)),
      );
  }
  return renderStructuredArgument(selector);
}

function professionId(compound: DataObject): string | undefined {
  const profession = asNumber(compound.Profession);
  if (profession === undefined) return undefined;
  const careers = CAREERS[profession] ?? CAREERS[0]!;
  return `minecraft:${careers[(asNumber(compound.Career) ?? 1) - 1] ?? careers[0]}`;
}

function clampLevel(level: number): number {
  return Math.min(Math.max(level, 1), 5);
}

function replaceVillagerData(compound: DataObject, data: DataObject): void {
  replaceProperties(
    compound,
    Object.entries(compound).flatMap(([key, value]) => {
      if (key === 'Profession') return [['VillagerData', data] as const];
      return LEGACY_FIELDS.includes(key) ? [] : [[key, value] as const];
    }),
  );
}
