import {
  type Change,
  type DataObject,
  type DataValue,
  Literal,
  replaceProperties,
  stringifySnbt,
  type,
  type Usage,
  updateCommands,
} from '#patch-api';

const LINES = ['Text1', 'Text2', 'Text3', 'Text4'];
const EMPTY_LINE = '{"text":""}';

export const signChange: Change = {
  title: 'Signs have two sides, and their old text is the `front_text`',
  at: type('OldSign'),
  update: moveToFront,
  paths: Object.fromEntries(LINES.map((line, index) => [line, { path: linePath(index) }])),
};

function moveToFront(sign: DataObject, usage: Usage): void {
  const { Color: color, GlowingText: isGlowing, ...others } = sign;
  const lines = LINES.filter((line) => sign[line] !== undefined);
  if (lines.length === 0 && color === undefined && isGlowing === undefined) return;
  const front: DataObject = {
    ...(color !== undefined && { color }),
    ...(isGlowing !== undefined && { has_glowing_text: isGlowing }),
  };
  const { isPattern, isPartial, report } = usage;
  if (isPattern) {
    if (lines.length > 0) {
      front.messages = lines.map((line) => sign[line]!);
      report.warning(
        'The lines of a sign are now a list. This check matches the text in any line. To check a certain line, use `execute if data block <pos> front_text.messages[<index>]`.',
      );
    }
  } else if (!isPartial || lines.length === LINES.length) {
    // The game discards the text if the list does not have exactly four valid lines.
    front.messages = LINES.map((line) => toValidLine(sign[line]));
  } else if (!lines.every((line) => writeLine(line, sign[line]!, usage))) {
    report.unsupported(
      'The lines of a sign are now stored in the list `front_text.messages`, which cannot be merged partially. Use one command per line: `data modify block <pos> front_text.messages[0] set value ...`.',
    );
    return;
  }
  const remaining = Object.entries(others).filter(([key]) => !LINES.includes(key));
  const hasFront = Object.keys(front).length > 0;
  replaceProperties(sign, [
    ...remaining,
    ...(hasFront ? ([['front_text', front]] satisfies [string, DataValue][]) : []),
  ]);
  if (isPattern || isPartial || sign.is_waxed !== undefined) return;
  sign.is_waxed = new Literal('1b');
  report.info(
    'Players can now edit placed signs, so this sign got `is_waxed:1b`, which prevents it as before. Players can no longer dye it either. Remove `is_waxed` if they should be able to change it.',
  );
}

function writeLine(line: string, text: DataValue, { runFirst }: Usage): boolean {
  const path = linePath(LINES.indexOf(line));
  const value = stringifySnbt(toValidLine(text));
  return runFirst?.(`data modify block @s ${path} set value ${value}`) ?? false;
}

/** Lines that are not valid text components were empty. */
function toValidLine(line: DataValue | undefined): DataValue {
  if (line instanceof Literal) return line;
  if (typeof line !== 'string') return EMPTY_LINE;
  try {
    const component: unknown = JSON.parse(line);
    const isEmpty = component === null || (Array.isArray(component) && component.length === 0);
    return isEmpty ? EMPTY_LINE : line;
  } catch {
    return EMPTY_LINE;
  }
}

function linePath(index: number): string {
  return `front_text.messages[${index}]`;
}

/** Without one of its four lines, the whole text would be invalid. */
export const keepRemovedLines = updateCommands({
  title: 'Empty lines of signs instead of removing them',
  commands: 'data',
  update: (command) => {
    const [action, , ...target] = command.args;
    if (action !== 'remove' || !/\bfront_text\.messages\[\d\]$/.test(target.at(-1) ?? '')) return;
    command.args = ['modify', ...command.args.slice(1), 'set', 'value', `'${EMPTY_LINE}'`];
  },
});
