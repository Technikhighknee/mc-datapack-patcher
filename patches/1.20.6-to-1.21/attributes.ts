import {
  asIntegerList,
  asNumber,
  type Change,
  type Command,
  checksum,
  type DataObject,
  type DataValue,
  type Reporter,
  replaceProperties,
  type,
  type Usage,
} from '#patch-api';

/** The game gave the modifiers of vanilla tools and weapons new names. */
const VANILLA_MODIFIERS: Record<string, string> = {
  'cb3f55d3-645c-4f38-a497-9c13a33db5cf': 'minecraft:base_attack_damage',
  'fa233e1c-4180-4865-b01b-bcce9785aca3': 'minecraft:base_attack_speed',
};

const OPERATIONS = ['add_value', 'add_multiplied_base', 'add_multiplied_total'];

/**
 * Converts a UUID to a modifier identifier. Minecraft upgrades existing worlds the same way, so
 * commands keep addressing modifiers that were applied before the upgrade.
 */
export function uuidToModifierId(uuid: DataValue | undefined): string | undefined {
  const canonical = canonicalUuid(uuid);
  return canonical && (VANILLA_MODIFIERS[canonical] ?? `minecraft:${canonical}`);
}

function canonicalUuid(uuid: DataValue | undefined): string | undefined {
  if (typeof uuid === 'string') {
    const parts = uuid.toLowerCase().split('-');
    const lengths = [8, 4, 4, 4, 12];
    const isUuid =
      parts.length === 5 && parts.every((part) => /^[0-9a-f]+$/.test(part) && part.length <= 12);
    // Commands accept shortened UUIDs such as 1-0-0-0-1.
    return isUuid
      ? parts
          .map((part, index) => part.padStart(lengths[index]!, '0').slice(-lengths[index]!))
          .join('-')
      : undefined;
  }
  const integers = asIntegerList(uuid);
  if (integers?.length !== 4) return undefined;
  const hex = integers.map((part) => (part >>> 0).toString(16).padStart(8, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** UUIDs are valid identifiers, so macros can still build them: `1-0-0-0-$(level)`. */
function macroToModifierId(uuid: string, report: Reporter): string | undefined {
  const parts = uuid.split(/(\$\([A-Za-z0-9_]+\))/);
  const isUuid = parts.every((part, index) => index % 2 === 1 || /^[0-9a-f-]*$/i.test(part));
  if (parts.length === 1 || !isUuid) return undefined;
  report.warning(
    `The modifier UUID \`${uuid}\` depends on a macro, so its text is now used as the identifier. Make sure that all commands write this modifier in the same way, without capital letters.`,
  );
  return parts.map((part, index) => (index % 2 === 1 ? part : part.toLowerCase())).join('');
}

/** `/attribute <target> <attribute> modifier (add <uuid> <name> ...|remove <uuid>|value get <uuid>)` */
export function convertAttributeCommand({ args }: Command, { report }: { report: Reporter }): void {
  if (args[2] !== 'modifier') return;
  const uuidIndex = args[3] === 'value' ? 5 : 4;
  const uuid = args[uuidIndex] ?? '';
  const id = uuidToModifierId(uuid) ?? macroToModifierId(uuid, report);
  if (!id) {
    report.unsupported(
      `The modifier UUID \`${uuid}\` cannot be converted. Replace it with an identifier such as \`example:speed_boost\`${args[3] === 'add' ? ' and remove the name' : ''}.`,
    );
    return;
  }
  args[uuidIndex] = id;
  if (args[3] === 'add') args.splice(uuidIndex + 1, 1);
}

export const ATTRIBUTE_CHANGES: Change[] = [
  {
    title: 'The modifiers of entities have lowercase properties and a name for the operation',
    at: type('AttributeModifier'),
    values: {
      Operation: {
        convert: (operation) => OPERATIONS[asNumber(operation) ?? -1],
        advice:
          'The operation of an attribute modifier is now a name such as `add_value` instead of a number.',
      },
    },
    rename: { Amount: 'amount', Operation: 'operation' },
  },
  {
    title: 'Entities store `attributes` with `id`, `base` and `modifiers`',
    at: type('LivingEntity'),
    rename: { Attributes: 'attributes' },
  },
  {
    title: 'The properties of attributes are lowercase',
    at: type('Attribute'),
    rename: { Name: 'id', Base: 'base', Modifiers: 'modifiers' },
  },
  {
    title: 'Attribute modifiers have an identifier instead of a UUID and a name',
    at: [type('AttributeModifier'), type('AttributeModifiersPredicateEntry')],
    update: convertModifier,
    mentions: ['UUID', 'Name', 'uuid', 'name'],
  },
];

/** Entities write the same properties with a capital letter, and the loot function has an `id`. */
function convertModifier(modifier: DataObject, usage: Usage): void {
  if (usage.parents.at(-1)?.types.includes('SetAttributes')) {
    convertLootModifier(modifier, usage);
    return;
  }
  const { UUID, Name, uuid = UUID, name = Name, ...others } = modifier;
  if (uuid === undefined && name === undefined) return;
  const id = uuidToModifierId(uuid);
  if (!id) {
    usage.report.unsupported(
      'Attribute modifiers now have an `id` such as `example:speed_boost` instead of a UUID and a name. This one cannot be converted.',
    );
    return;
  }
  if (typeof Name === 'string') {
    usage.report.info(
      `The modifier name "${Name}" was removed because modifiers are identified by id.`,
    );
  }
  replaceProperties(modifier, Object.entries({ id, ...others }));
}

function convertLootModifier(modifier: DataObject, { report }: Usage): void {
  const id = uuidToModifierId(modifier.id) ?? idFromContent(modifier, report);
  if (!id) {
    report.unsupported('An attribute modifier has no usable UUID. Give it an `id` manually.');
    return;
  }
  const entries = Object.entries(modifier).filter(([key]) => key !== 'id' && key !== 'name');
  replaceProperties(modifier, [['id', id], ...entries]);
}

/**
 * Loot functions could omit the UUID, and every item received a random one. The new id depends on
 * everything that distinguishes the modifier. Otherwise, the pieces of an armor with a modifier of
 * the same name would no longer add up.
 */
function idFromContent(modifier: DataObject, report: Reporter): string | undefined {
  if (modifier.id !== undefined) return undefined;
  const label = typeof modifier.name === 'string' ? modifier.name : '';
  const name = /[a-z0-9]/i.test(label) ? label : String(modifier.attribute);
  const path = name
    .replace(/^minecraft:/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_./-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const id = `datapack_patcher:${path}_${checksum(JSON.stringify(modifier))}`;
  report.warning(
    `The modifier of \`${modifier.attribute}\` had a random UUID for every item and now has the fixed id \`${id}\`. If the same item receives it several times, it only counts once.`,
  );
  return id;
}
