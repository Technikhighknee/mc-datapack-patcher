import { type DataValue, isObject, renameKey } from '#patch-api';
import { convertModifier } from './item-modifiers.ts';
import { convertCondition } from './loot-conditions.ts';
import { convertFields, toFloatProvider, toIntProvider } from './number-providers.ts';

export function convertVillagerTrade(trade: DataValue): void {
  if (!isObject(trade)) return;
  for (const cost of [trade.wants, trade.additional_wants]) {
    if (isObject(cost)) convertFields(cost, ['count'], toIntProvider);
  }
  convertFields(trade, ['max_uses', 'xp'], toIntProvider);
  convertFields(trade, ['reputation_discount'], toFloatProvider);
  convertFields(trade, ['merchant_predicate'], convertCondition);
  renameKey(trade, 'given_item_modifiers', 'given_item_modifier');
  convertFields(trade, ['given_item_modifier'], convertModifier);
}

export function convertTradeSet(tradeSet: DataValue): void {
  if (isObject(tradeSet)) convertFields(tradeSet, ['amount'], toIntProvider);
}
