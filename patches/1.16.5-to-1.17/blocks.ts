import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  parseStructuredArgument,
  type Reporter,
  renderStructuredArgument,
  withoutDefaultNamespace,
} from '#patch-api';

type Location = { report: Reporter };

const AMBIGUOUS_CAULDRON =
  'Cauldrons with water are the block `water_cauldron` now, so this condition only matches empty cauldrons. Check for `cauldron`, `water_cauldron` or the tag `#minecraft:cauldrons`, depending on what you need.';

/** Converts blocks in commands such as `setblock ~ ~ ~ cauldron[level=3]`. */
export function convertBlockArguments(command: Command): void {
  const { args } = command;
  const convert = (index: number, isCondition: boolean) => {
    if (args[index] !== undefined) args[index] = convertBlock(args[index], isCondition);
  };
  switch (withoutDefaultNamespace(command.name)) {
    case 'setblock':
      convert(3, false);
      break;
    case 'fill':
      convert(6, false);
      if (args[7] === 'replace') convert(8, true);
      break;
    case 'clone':
      if (args[9] === 'filtered') convert(10, true);
      break;
    case 'particle':
      if (/^(?:minecraft:)?(?:block|falling_dust)$/.test(args[0] ?? '')) convert(1, false);
      break;
    case 'execute':
      args.forEach((argument, index) => {
        const isTest = args[index - 1] === 'if' || args[index - 1] === 'unless';
        if (argument === 'block' && isTest) convert(index + 4, true);
      });
      break;
  }
}

function convertBlock(argument: string, isCondition: boolean): string {
  const block = parseStructuredArgument(argument);
  const { head } = block;
  const states = block.brackets ?? [];
  const namespace = head.startsWith('minecraft:') ? 'minecraft:' : '';
  if (isSameId(head, 'grass_path')) block.head = `${namespace}dirt_path`;
  if (isSameId(head, 'cauldron')) {
    const level = states.find((entry) => entry.key.trim() === 'level')?.value.trim();
    if (level !== undefined && level !== '0') block.head = `${namespace}water_cauldron`;
    if (level === '0') block.brackets = undefined;
    if (level === undefined && isCondition) block.head = '#minecraft:cauldrons';
  }
  const isStructureBlock = !isCondition && isSameId(head, 'structure_block');
  if (isStructureBlock && !states.some((entry) => entry.key.trim() === 'mode')) {
    // The mode of a new structure block was `save` before and is `load` now.
    const separator = states.length > 0 ? ',' : '';
    block.brackets = [...states, { separator, key: 'mode', operator: '=', value: 'save' }];
  }
  return renderStructuredArgument(block);
}

/** Converts block states in data, e.g. `{Name:"minecraft:cauldron",Properties:{level:"3"}}`. */
export function convertBlockState(compound: DataObject): void {
  const { Name, Properties } = compound;
  if (!isSameId(Name, 'cauldron') || !isObject(Properties)) return;
  const level = Properties.level;
  if (level === undefined) return;
  if (String(level) === '0') delete compound.Properties;
  else compound.Name = 'minecraft:water_cauldron';
}

/** Converts the blocks on which an item can be used in adventure mode. */
export function convertAdventureBlocks(compound: DataObject): void {
  for (const key of ['CanPlaceOn', 'CanDestroy']) {
    const blocks = compound[key];
    if (!Array.isArray(blocks)) continue;
    compound[key] = blocks.map((block) =>
      typeof block === 'string' ? convertBlock(block, true) : block,
    );
  }
}

/** Converts `{ "block": "cauldron", "properties": { "level": "3" } }`. */
export function convertBlockCondition(object: DataObject, { report }: Location): void {
  const isTest = object.condition !== undefined;
  // Location predicates contain the block and its state in an object.
  const condition = isObject(object.block) ? object.block : object;
  if (!isSameId(condition.block, 'cauldron') || object.function !== undefined) return;
  const key = condition.properties === undefined ? 'state' : 'properties';
  const states = condition[key];
  const level = isObject(states) ? states.level : undefined;
  if (level === undefined || isObject(level)) {
    // Other criteria are about placing a cauldron, which is still empty.
    if (isTest || condition !== object) report.unsupported(AMBIGUOUS_CAULDRON);
  } else if (String(level) === '0') {
    delete condition[key];
  } else {
    condition.block = 'minecraft:water_cauldron';
  }
}

/** Block tags with cauldrons keep matching cauldrons that contain water. */
export function addWaterCauldron(json: DataValue): void {
  if (!isObject(json) || !Array.isArray(json.values)) return;
  json.values = json.values.flatMap((value) =>
    isSameId(value, 'cauldron') ? [value, 'minecraft:water_cauldron'] : [value],
  );
}
