import { type Change, isObject, type } from '#patch-api';

const MARKER = 'minecraft:custom_data';

/** The patch to 1.20.5 marks the icons that were air, because there was no replacement yet. */
export const invisibleIconChange: Change = {
  title: 'Icons can be invisible with the model of air',
  at: type('AdvancementDisplay'),
  update: ({ icon }) => {
    const components = isObject(icon) ? icon.components : undefined;
    const marker = isObject(components) ? components[MARKER] : undefined;
    if (!isObject(components) || !isObject(marker) || marker.datapack_patcher !== 'air') return;
    delete components[MARKER];
    components['minecraft:item_model'] = 'minecraft:air';
  },
};
