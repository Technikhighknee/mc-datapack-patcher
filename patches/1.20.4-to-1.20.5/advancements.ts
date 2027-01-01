import { type Change, type DataObject, isObject, isSameId, type, type Usage } from '#patch-api';
import { parseData, toJson } from './snbt.ts';

export const ADVANCEMENT_CHANGES: Change[] = [
  {
    title: 'Icons of advancements are item stacks with components',
    at: type('AdvancementIcon'),
    update: convertIcon,
  },
  {
    title: 'The trigger `item_used_on_block` only fires if the item has an effect on the block',
    at: type('Advancement'),
    update: ({ criteria }, { report }) => {
      const used = Object.values(isObject(criteria) ? criteria : {}).some(
        (criterion) => isObject(criterion) && isSameId(criterion.trigger, 'item_used_on_block'),
      );
      if (!used) return;
      report.warning(
        'The trigger `item_used_on_block` now only fires if the item itself has an effect on the block. Use `any_block_use` to detect every interaction.',
      );
    },
  },
];

function convertIcon(icon: DataObject, { report }: Usage): void {
  const { item, nbt } = icon;
  if (typeof item !== 'string') return;
  // The data was already converted from a tag to components.
  const components = typeof nbt === 'string' ? parseData(nbt) : {};
  if (!isObject(components)) {
    report.unsupported('The `nbt` of this icon cannot be read. Use `components` instead.');
    return;
  }
  delete icon.item;
  delete icon.nbt;
  icon.id = item;
  if (Object.keys(components).length > 0) icon.components = toJson(components);
}
