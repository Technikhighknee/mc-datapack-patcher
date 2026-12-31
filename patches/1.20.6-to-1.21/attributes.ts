import {
  asIntegerList,
  asNumber,
  type Command,
  type DataObject,
  type DataValue,
  type ItemComponents,
  isObject,
  type Reporter,
  replaceProperties,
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

/** `/attribute <target> <attribute> modifier (add <uuid> <name> ...|remove <uuid>|value get <uuid>)` */
export function convertAttributeCommand({ args }: Command, { report }: { report: Reporter }): void {
  if (args[2] !== 'modifier') return;
  const uuidIndex = args[3] === 'value' ? 5 : 4;
  const id = uuidToModifierId(args[uuidIndex]);
  if (!id) {
    report.unsupported(
      `The modifier UUID \`${args[uuidIndex] ?? ''}\` cannot be converted. Replace it with an identifier such as \`example:speed_boost\`${args[3] === 'add' ? ' and remove the name' : ''}.`,
    );
    return;
  }
  args[uuidIndex] = id;
  if (args[3] === 'add') args.splice(uuidIndex + 1, 1);
}

export function convertComponentModifiers(components: ItemComponents, report: Reporter): void {
  const component = components.get('attribute_modifiers');
  const modifiers = isObject(component) ? component.modifiers : component;
  if (Array.isArray(modifiers)) convertModifiers(modifiers, 'uuid', report);
}

export function convertSetAttributes(lootFunction: DataObject, report: Reporter): void {
  const { modifiers } = lootFunction;
  if (Array.isArray(modifiers)) convertModifiers(modifiers, 'id', report);
  else if (isObject(modifiers)) convertModifiers([modifiers], 'id', report);
}

function convertModifiers(modifiers: DataValue[], uuidProperty: string, report: Reporter): void {
  for (const modifier of modifiers) {
    if (!isObject(modifier)) continue;
    const id =
      uuidToModifierId(modifier[uuidProperty]) ?? idFromName(modifier, uuidProperty, report);
    if (!id) {
      report.unsupported('An attribute modifier has no usable UUID. Give it an `id` manually.');
      continue;
    }
    const entries = Object.entries(modifier).filter(
      ([key]) => key !== uuidProperty && key !== 'name',
    );
    replaceProperties(modifier, [['id', id], ...entries]);
  }
}

/** Loot functions could omit the UUID and received a random one for every item. */
function idFromName(
  modifier: DataObject,
  uuidProperty: string,
  report: Reporter,
): string | undefined {
  if (modifier[uuidProperty] !== undefined || typeof modifier.name !== 'string') return undefined;
  const path = modifier.name
    .toLowerCase()
    .replace(/[^a-z0-9_./-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (path === '') return undefined;
  report.warning(
    `The modifier "${modifier.name}" had a random UUID and now has the fixed id \`minecraft:${path}\`. Modifiers with equal ids do not stack.`,
  );
  return `minecraft:${path}`;
}

export function convertEntityAttributes(entity: DataObject, report: Reporter): void {
  const attributes = entity.Attributes;
  if (!Array.isArray(attributes)) return;
  const converted = attributes.map((attribute) => convertEntityAttribute(attribute, report));
  if (converted.includes(undefined)) {
    report.unsupported('This `Attributes` entity data cannot be converted automatically.');
    return;
  }
  replaceProperties(
    entity,
    Object.entries(entity).map(([key, value]) =>
      key === 'Attributes' ? ['attributes', converted as DataValue[]] : [key, value],
    ),
  );
}

function convertEntityAttribute(attribute: DataValue, report: Reporter): DataObject | undefined {
  if (!isObject(attribute)) return undefined;
  const { Name, Base, Modifiers, ...unknown } = attribute;
  if (Name === undefined || Object.keys(unknown).length > 0) return undefined;
  const modifiers = Array.isArray(Modifiers)
    ? Modifiers.map((modifier) => convertEntityModifier(modifier, report))
    : undefined;
  if (modifiers?.includes(undefined)) return undefined;
  const result: DataObject = { id: Name };
  if (Base !== undefined) result.base = Base;
  if (modifiers) result.modifiers = modifiers as DataValue[];
  return result;
}

function convertEntityModifier(modifier: DataValue, report: Reporter): DataObject | undefined {
  if (!isObject(modifier)) return undefined;
  const id = uuidToModifierId(modifier.UUID);
  const operation = OPERATIONS[asNumber(modifier.Operation) ?? 0];
  if (!id || !operation || modifier.Amount === undefined) return undefined;
  if (typeof modifier.Name === 'string') {
    report.info(
      `The modifier name "${modifier.Name}" was removed because modifiers are identified by id.`,
    );
  }
  return { id, amount: modifier.Amount, operation };
}
