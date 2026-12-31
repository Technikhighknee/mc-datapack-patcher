import { type DataObject, type DataValue, isObject, isSameId, type Reporter } from '#patch-api';
import { currentItemId } from './identifiers.ts';
import { convertItemTag } from './item-tag.ts';
import { parseData, toJson } from './snbt.ts';

export function convertAdvancement(advancement: DataValue, report: Reporter): void {
  if (!isObject(advancement)) return;
  if (isObject(advancement.display) && isObject(advancement.display.icon)) {
    advancement.display.icon = convertIcon(advancement.display.icon, report);
  }
  const criteria = isObject(advancement.criteria) ? Object.values(advancement.criteria) : [];
  if (criteria.some((criterion) => isObject(criterion) && usesItemOnBlock(criterion))) {
    report.warning(
      'The trigger `item_used_on_block` now only fires if the item itself has an effect on the block. Use `any_block_use` to detect every interaction.',
    );
  }
}

const usesItemOnBlock = (criterion: DataObject) =>
  isSameId(criterion.trigger, 'item_used_on_block');

function convertIcon(icon: DataObject, report: Reporter): DataObject {
  const { item, nbt } = icon;
  if (typeof item !== 'string') return icon;
  const id = currentItemId(item);
  if (nbt === undefined) return { id };
  const tag = typeof nbt === 'string' ? parseData(nbt) : undefined;
  if (!isObject(tag)) {
    report.unsupported('The `nbt` of this icon cannot be read. Use `components` instead.');
    return icon;
  }
  const components = convertItemTag(tag, id, { report });
  return Object.keys(components).length === 0 ? { id } : { id, components: toJson(components) };
}
