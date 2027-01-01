import { asNumber, type Command, type DataObject, type Reporter } from '#patch-api';

type Location = { report: Reporter };

/** `replaceitem entity @s <slot> <item>` is `item replace entity @s <slot> with <item>` now. */
export function convertReplaceItem(command: Command): void {
  const { args } = command;
  const slot = args[0] === 'block' ? 4 : 2;
  if (args.length < slot + 2) return;
  command.name = 'item';
  command.args = ['replace', ...args.slice(0, slot + 1), 'with', ...args.slice(slot + 1)];
}

export function reportLargeGive({ args }: Command, { report }: Location): void {
  if (Number(args[2]) <= 6400 || args[2] === undefined || Number.isNaN(Number(args[2]))) return;
  report.unsupported(
    '`/give` is limited to 100 stacks now, so this command fails. Split it into several commands.',
  );
}

const LARGEST_BORDER = 59_999_968;

export function limitBorder({ args }: Command, { report }: Location): void {
  const size = Number(args[1]);
  if ((args[0] !== 'set' && args[0] !== 'add') || !(Math.abs(size) > LARGEST_BORDER)) return;
  args[1] = String(Math.sign(size) * LARGEST_BORDER);
  report.warning(
    `The size of the world border is limited to ${LARGEST_BORDER} now, so this command uses it instead of ${size}.`,
  );
}

const LIMITS = [
  { key: 'Size', maximum: 126, description: 'The `Size` of slimes' },
  { key: 'Radius', maximum: 32, description: 'The `Radius` of area effect clouds' },
  { key: 'ExplosionPower', maximum: 127, description: 'The `ExplosionPower` of fireballs' },
];

export function reportLimits(compound: DataObject, { report }: Location): void {
  for (const { key, maximum, description } of LIMITS) {
    if ((asNumber(compound[key]) ?? 0) <= maximum) continue;
    report.unsupported(`${description} is limited to ${maximum} now. Use a smaller number.`);
  }
}
