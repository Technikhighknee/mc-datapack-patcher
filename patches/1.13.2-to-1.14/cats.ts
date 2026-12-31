import {
  asNumber,
  type Command,
  type DataObject,
  isObject,
  isSameId,
  mapEmbeddedData,
  parseStructuredArgument,
  type Reporter,
} from '#patch-api';

const REVIEW_OCELOTS =
  'Cats are now the separate entity type `cat`. The type `ocelot` only matches wild ocelots, which cannot be tamed anymore. Use `cat` if this refers to tamed cats.';

/** `summon ocelot ~ ~ ~ {CatType:1}` creates a cat now. */
export function convertSummonedCats(command: Command): void {
  mapEmbeddedData(command.args[4] ?? '', (value) => {
    if (isObject(value) && isSameId(command.args[0], 'ocelot') && isCat(value)) {
      command.args[0] = catId(command.args[0]!);
    }
    return value;
  });
}

/** Entities inside other data, such as passengers and spawners. */
export function convertNestedCats(compound: DataObject): void {
  if (isSameId(compound.id, 'ocelot') && isCat(compound)) compound.id = catId(compound.id);
}

/** Minecraft upgrades existing ocelots by the same rule. */
function isCat(entity: DataObject): boolean {
  return (asNumber(entity.CatType) ?? 0) !== 0;
}

function catId(ocelotId: unknown): string {
  return String(ocelotId).replace('ocelot', 'cat');
}

export function reviewOcelotSelectors(command: Command, { report }: { report: Reporter }): void {
  const selectsOcelots = command.args
    .slice(0, command.freeTextStart)
    .filter((argument) => argument.startsWith('@'))
    .flatMap((argument) => parseStructuredArgument(argument).brackets ?? [])
    .some(({ key, value }) => key.trim() === 'type' && isSameId(value.trim(), 'ocelot'));
  if (selectsOcelots) report.warning(REVIEW_OCELOTS);
}

/** Only cats can be tamed, but both types can be bred, killed or hurt. */
export function convertCatCriterion(criterion: DataObject, report: Reporter): void {
  const conditions = criterion.conditions;
  if (!isObject(conditions)) return;
  if (isSameId(criterion.trigger, 'tame_animal')) {
    const { entity } = conditions;
    if (isObject(entity) && isSameId(entity.type, 'ocelot')) entity.type = catId(entity.type);
  } else if (/"type":"(?:minecraft:)?ocelot"/.test(JSON.stringify(conditions))) {
    report.warning(REVIEW_OCELOTS);
  }
}
