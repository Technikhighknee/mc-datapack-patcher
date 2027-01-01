import { type Change, type DataObject, isObject, isSameId, type, type Usage } from '#patch-api';
import { cauldronsWith } from './blocks.ts';

export const predicateChanges: Change[] = [
  {
    title: 'Item predicates check a list of `items` instead of one `item`',
    at: type('ItemPredicate'),
    rename: { item: 'items' },
    values: { item: { convert: (item) => (typeof item === 'string' ? [item] : item) } },
  },
  {
    title: 'Block predicates check a list of `blocks` instead of one `block`',
    at: type('BlockPredicate'),
    update: checkCauldrons,
    rename: { block: 'blocks' },
    values: { block: { convert: (block) => (typeof block === 'string' ? [block] : block) } },
  },
];

function checkCauldrons(predicate: DataObject, { report }: Usage): void {
  if (!isSameId(predicate.block, 'cauldron')) return;
  const cauldrons = cauldronsWith(predicate.state);
  const states = cauldrons.flatMap(({ properties }) => (properties ? [properties] : []));
  if (cauldrons.length > 1 && states.length > 0) {
    report.unsupported(
      'Empty cauldrons and cauldrons with water are different blocks now, and only `water_cauldron` has a `level`. Check them with two predicates.',
    );
    return;
  }
  predicate.block = cauldrons.map(({ block }) => `minecraft:${block}`);
  if (!isObject(states[0])) delete predicate.state;
  else predicate.state = states[0];
}
