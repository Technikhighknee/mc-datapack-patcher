import { type Change, reference } from '#patch-api';

export const identifierChanges: Change[] = [
  {
    title: 'Some block tags were renamed',
    at: reference('tags/block'),
    rename: {
      carpets: 'wool_carpets',
      polar_bears_spawnable_on_in_frozen_ocean: 'polar_bears_spawnable_on_alternate',
    },
  },
  {
    title: 'Some item tags were renamed',
    at: reference('tags/item'),
    rename: { carpets: 'wool_carpets', occludes_vibration_signals: 'dampens_vibrations' },
  },
  {
    title: 'Different causes share a game event',
    at: reference('game_event'),
    rename: {
      block_press: 'block_activate',
      block_switch: 'block_activate',
      block_unpress: 'block_deactivate',
      block_unswitch: 'block_deactivate',
      drinking_finish: 'drink',
      elytra_free_fall: 'elytra_glide',
      entity_damaged: 'entity_damage',
      entity_killed: 'entity_die',
      fishing_rod_cast: 'item_interact_start',
      fishing_rod_reel_in: 'item_interact_finish',
      mob_interact: 'entity_interact',
      ravager_roar: 'entity_roar',
      ring_bell: 'block_change',
      shulker_close: 'container_close',
      shulker_open: 'container_open',
      wolf_shaking: 'entity_shake',
    },
    becomes: {
      minecart_moving: {
        ids: [],
        difference:
          'The game event `minecart_moving` was removed, so moving minecarts no longer cause vibrations.',
      },
    },
  },
  {
    // Nothing in the world had these types, so nobody misses them.
    title: 'The points of interest `unemployed` and `nitwit` were removed',
    at: reference('point_of_interest_type'),
    becomes: { unemployed: { ids: [] }, nitwit: { ids: [] } },
  },
];
