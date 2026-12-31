import {
  asNumber,
  type Command,
  type DataObject,
  isObject,
  isSameId,
  mapEmbeddedData,
  parseStructuredArgument,
  type Reporter,
  renameKey,
  renderStructuredArgument,
} from '#patch-api';
import { dataPathIndexes } from './paths.ts';

const DIMENSIONS = new Map([
  [-1, 'minecraft:the_nether'],
  [0, 'minecraft:overworld'],
  [1, 'minecraft:the_end'],
]);

const NO_DIMENSION =
  'Only players store their `Dimension` now, so this condition never matches other entities. Select them with `execute in <dimension>` and a selector that has a `distance` or `x`, `y`, `z`, `dx`, `dy`, `dz`.';

/** Bees and zombified piglins store their anger in the same way now. */
export function convertAnger(compound: DataObject): void {
  const anger = asNumber(compound.Anger);
  if (anger === undefined || compound.AngerTime !== undefined) return;
  // Data conditions compare the number type as well. It used to be a short for zombified piglins.
  compound.Anger = anger;
  renameKey(compound, 'Anger', 'AngerTime');
}

/** Converts `nbt={Dimension:-1}` in selectors that can only select players. */
export function convertDimensionConditions(
  command: Command,
  { report }: { report: Reporter },
): void {
  command.args = command.args.map((argument, index) => {
    if (index >= command.freeTextStart || !argument.startsWith('@')) return argument;
    const selector = parseStructuredArgument(argument);
    const brackets = selector.brackets ?? [];
    const type = brackets.find(({ key }) => key.trim() === 'type')?.value.trim();
    const mayBePlayer = type === undefined || isSameId(type, 'player');
    const selectsPlayers = selector.head === '@e' ? isSameId(type, 'player') : mayBePlayer;
    for (const entry of brackets) {
      if (entry.key.trim() !== 'nbt') continue;
      const [, negation, data] = /^(!?)([\s\S]*)$/.exec(entry.value)!;
      const convert = (text: string) => convertDimension(text, selectsPlayers, report);
      entry.value = negation + convert(data!);
    }
    return renderStructuredArgument(selector);
  });
}

/** Converts the `nbt` of entity predicates in JSON files. */
export function convertDimensionPredicate(
  predicate: DataObject,
  { report }: { report: Reporter },
): void {
  if (typeof predicate.nbt !== 'string') return;
  const mayBePlayer = predicate.type === undefined || isSameId(predicate.type, 'player');
  predicate.nbt = convertDimension(predicate.nbt, mayBePlayer, report);
}

function convertDimension(text: string, selectsPlayers: boolean, report: Reporter): string {
  return mapEmbeddedData(text, (value) => {
    if (!isObject(value) || value.Dimension === undefined) return value;
    const dimension = DIMENSIONS.get(asNumber(value.Dimension) ?? Number.NaN);
    if (!selectsPlayers) report.unsupported(NO_DIMENSION);
    else if (dimension) value.Dimension = dimension;
    return value;
  });
}

const REMOVED_FIELDS: [pattern: RegExp, message: string][] = [
  [
    /^(?:(?:.*UUID|LoveCause|ConversionPlayer)(?:Most|Least)|OwnerUUID|TrustedUUIDs|target_uuid)$/,
    'This data path refers to a UUID in the old format. UUIDs are arrays of four integers now, for example `UUID[0]`, and `OwnerUUID` was renamed to `Owner`, `TrustedUUIDs` to `Trusted` and `target_uuid` to `Target`.',
  ],
  [
    /^Dimension$/,
    'Only players store their `Dimension` now, and it is an identifier such as `minecraft:the_nether` instead of a number. Check for it with `nbt={Dimension:"minecraft:the_nether"}`.',
  ],
  [
    /^(?:Anger|HurtBy|Angry)$/,
    'The anger of mobs is stored in `AngerTime` and `AngryAt` now. Update this data path.',
  ],
];

export function reportRemovedPaths(command: Command, { report }: { report: Reporter }): void {
  for (const index of dataPathIndexes(command)) {
    const fields = command.args[index]!.split(/[.[\]{}]/);
    const removed = REMOVED_FIELDS.find(([pattern]) => fields.some((field) => pattern.test(field)));
    if (removed) report.unsupported(removed[1]);
  }
}

/** Wolves only stored whether they are angry, not for how long. */
export function reportAngryWolves(compound: DataObject, { report }: { report: Reporter }): void {
  if (asNumber(compound.Angry) === undefined) return;
  report.unsupported(
    'The wolf field `Angry` was replaced by `AngerTime` (in ticks) and `AngryAt` (the UUID of the target). Use them instead.',
  );
}
