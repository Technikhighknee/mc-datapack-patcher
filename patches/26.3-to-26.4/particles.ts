import { type Change, isSameId, reference, type } from '#patch-api';

export const particleChange: Change = {
  title: 'The particle `item` replaces `item_snowball`, and `current_down` has a radius',
  at: [type('Particle'), reference('particle_type')],
  // The object around the identifier also names the item.
  becomes: { item_snowball: { ids: ['minecraft:item'] } },
  update: (particle) => {
    if (isSameId(particle.type, 'item_snowball')) {
      particle.type = 'minecraft:item';
      particle.item = 'minecraft:snowball';
    } else if (isSameId(particle.type, 'current_down')) {
      // This radius was hard-coded.
      particle.radius ??= 0.5;
    }
  },
  mentions: ['item_snowball', 'current_down'],
};
