import { asNumber, type DataObject, type ItemComponents, isObject } from '#patch-api';

/**
 * The level 0 is an error now. It had no effect except that the item glinted, which is the reason
 * why datapacks use it.
 */
export function removeLevelsOfZero(components: ItemComponents): void {
  for (const name of ['enchantments', 'stored_enchantments']) {
    const component = components.get(name);
    if (!isObject(component)) continue;
    const levels: DataObject = isObject(component.levels) ? component.levels : component;
    const unused = Object.keys(levels).filter((id) => asNumber(levels[id]) === 0);
    if (unused.length === 0) continue;
    for (const id of unused) delete levels[id];
    const isEmpty = Object.values(levels).every((level) => asNumber(level) === undefined);
    if (isEmpty && name === 'enchantments' && !components.mentions('enchantment_glint_override')) {
      components.set('enchantment_glint_override', true);
    }
  }
}
