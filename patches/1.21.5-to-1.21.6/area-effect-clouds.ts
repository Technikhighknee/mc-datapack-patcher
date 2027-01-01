import { type DataObject, isObject, isSameId, type Usage } from '#patch-api';

/** Until now, the potion of a cloud replaced the color of these particles. */
const COLORED_BY_POTION = ['entity_effect', 'tinted_leaves'];

/** Keeps what a cloud looks like, because `custom_particle` is shown exactly as written. */
export function keepPotionColor(cloud: DataObject, { report, isPattern }: Usage): void {
  const particle = cloud.Particle;
  if (!isObject(particle)) return;
  if (!COLORED_BY_POTION.some((id) => isSameId(particle.type, id))) return;
  if (isPattern) {
    report.unsupported(
      'Area effect clouds no longer store the particle that belongs to their potion. Compare another field, for example `potion_contents` or a tag.',
    );
  } else if (isSameId(particle.type, 'entity_effect') && cloud.potion_contents !== undefined) {
    // This is what a cloud shows by default, in the color of the potion.
    delete cloud.Particle;
  } else {
    report.warning(
      'The color of this area effect cloud used to come from its potion contents. Now the `color` of `custom_particle` is shown. Check the color.',
    );
  }
}
