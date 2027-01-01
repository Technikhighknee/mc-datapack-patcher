import { type Command, createIdMapper, withoutDefaultNamespace } from '#patch-api';

/** The removed sounds only played another one, as `sounds.json` of 1.14.4 states. */
export const MIMICKED_SOUNDS: Record<string, { sound: string; volume: number; pitch: number }> = {
  'entity.parrot.imitate.enderman': { sound: 'entity.enderman.ambient', volume: 0.5, pitch: 1.7 },
  'entity.parrot.imitate.panda': { sound: 'entity.panda.ambient', volume: 0.4, pitch: 1.8 },
  'entity.parrot.imitate.polar_bear': {
    sound: 'entity.polar_bear.ambient',
    volume: 0.5,
    pitch: 1.8,
  },
  'entity.parrot.imitate.wolf': { sound: 'entity.wolf.ambient', volume: 0.6, pitch: 1.8 },
  'entity.parrot.imitate.zombie_pigman': {
    sound: 'entity.zombie_pigman.ambient',
    volume: 0.4,
    pitch: 1.8,
  },
};

const renameSound = createIdMapper(
  Object.fromEntries(Object.entries(MIMICKED_SOUNDS).map(([id, { sound }]) => [id, sound])),
);

/** `/playsound <sound> <source> <targets> [<pos>] [<volume>] [<pitch>] [<minVolume>]` */
export function playMimickedSound({ args }: Command): void {
  const [id = '', source, targets, x = '~', y = '~', z = '~', volume = '1', pitch = '1', ...rest] =
    args;
  const mimicked = MIMICKED_SOUNDS[withoutDefaultNamespace(id)];
  if (!mimicked || !source || !targets || Number.isNaN(Number(volume) * Number(pitch))) return;
  const scale = (factor: number, by: number) => String(Number((factor * by).toFixed(4)));
  args.splice(
    0,
    args.length,
    renameSound(id)!,
    source,
    targets,
    x,
    y,
    z,
    scale(Number(volume), mimicked.volume),
    scale(Number(pitch), mimicked.pitch),
    ...rest,
  );
}
