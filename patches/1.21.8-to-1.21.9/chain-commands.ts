import {
  type Command,
  createIdMapper,
  mapEmbeddedData,
  parseStructuredArgument,
  type Reporter,
  renderStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';
import { CHAIN, RENAMED_ADVANCEMENT, RENAMED_LOOT_TABLE, renameChain } from './chain-data.ts';

const renameId = createIdMapper(CHAIN);
const renameAdvancement = createIdMapper(RENAMED_ADVANCEMENT);
const renameLootTable = createIdMapper(RENAMED_LOOT_TABLE);

/** An argument that is only an id, possibly quoted. */
const REMAINING_MENTION =
  /^["']?(?:minecraft:chain|(?:minecraft:)?(?:blocks|recipes\/decorations)\/chain)(?=["'[{]|$)/;

/** A filter in a data path, as in `Inventory[{id:"minecraft:chain"}].count`. */
const PATH_FILTER = /(\{[^{}]*\bid:\s*["']?minecraft:)chain(?![\w./-])/g;

/** Statistics that count blocks or items, as in `minecraft.mined:minecraft.chain`. */
const CRITERION =
  /^((?:minecraft\.)?(?:mined|crafted|used|broken|picked_up|dropped):(?:minecraft\.)?)chain$/;

export function renameChainInCommand(command: Command, { report }: { report: Reporter }): void {
  const { args } = command;
  for (let index = 0; index < command.freeTextStart; index++) {
    args[index] = renameInData(args[index]!, report);
  }
  const rename = (index: number, map: (argument: string) => string | undefined) => {
    const argument = args[index];
    if (argument !== undefined) args[index] = map(argument) ?? argument;
  };

  for (const index of findBlocksAndItems(command)) rename(index, renameBlockOrItem);
  switch (withoutDefaultNamespace(command.name)) {
    case 'data':
    case 'execute':
      for (const index of args.keys()) rename(index, renameInPath);
      break;
    case 'recipe':
      rename(2, renameId);
      break;
    case 'advancement':
      rename(3, renameAdvancement);
      break;
    case 'loot':
      for (const index of args.keys()) rename(index, renameLootTable);
      break;
    case 'scoreboard':
      if (args[0] === 'objectives' && args[1] === 'add') {
        rename(3, (criterion) => criterion.replace(CRITERION, `$1${CHAIN.chain}`));
      }
      break;
  }

  const syntax = args.slice(0, command.freeTextStart);
  if (syntax.some((argument) => REMAINING_MENTION.test(argument))) {
    report.warning(
      'This command may refer to the chain, which was renamed to `iron_chain`. Check it.',
    );
  }
}

/** Renames the chain in the data and in the components of an argument. */
function renameInData(argument: string, report: Reporter): string {
  if (/^[@[]/.test(argument)) {
    return mapEmbeddedData(argument, (data) => renameChain(data, report));
  }
  const structured = parseStructuredArgument(argument);
  for (const entry of structured.brackets ?? []) {
    const component = withoutDefaultNamespace(entry.key.trim());
    const [, quote = '', text = ''] = /^(["'])(.*)\1$/.exec(entry.value) ?? [];
    entry.value = quote
      ? quote + renameChain(text, report, component) + quote
      : mapEmbeddedData(entry.value, (data) => renameChain(data, report, component));
  }
  structured.data = mapEmbeddedData(structured.data, (data) => renameChain(data, report));
  return renderStructuredArgument(structured);
}

function renameInPath(argument: string): string {
  const isPath = /^\w/.test(argument);
  return isPath ? argument.replace(PATH_FILTER, `$1${CHAIN.chain}`) : argument;
}

/** Renames `chain`, `chain[axis=x]` and `chain{...}`. */
function renameBlockOrItem(argument: string): string {
  const [id] = /^[^[{]*/.exec(argument)!;
  return (renameId(id) ?? id) + argument.slice(id.length);
}

/** Returns the positions of all arguments that hold a block or an item. */
function findBlocksAndItems({ name, args }: Command): number[] {
  switch (withoutDefaultNamespace(name)) {
    case 'give':
    case 'clear':
      return [1];
    case 'setblock':
      return [3];
    case 'fill':
      return args[7] === 'replace' ? [6, 8] : [6];
    case 'clone':
      return args.includes('filtered') ? [args.indexOf('filtered') + 1] : [];
    case 'item':
      return args.includes('with') ? [args.indexOf('with') + 1] : [];
    case 'loot':
      // The tool is always last.
      return args.includes('mine') || args.includes('fish') ? [args.length - 1] : [];
    case 'execute':
      return args.flatMap((argument, index) =>
        argument === 'if' || argument === 'unless' ? findInCondition(args, index + 1) : [],
      );
    default:
      return [];
  }
}

/** `block <x> <y> <z> <block>` or `items (entity <target>|block <x> <y> <z>) <slots> <item>` */
function findInCondition(args: string[], start: number): number[] {
  if (args[start] === 'block') return [start + 4];
  if (args[start] !== 'items') return [];
  return [start + (args[start + 1] === 'entity' ? 4 : 6)];
}
