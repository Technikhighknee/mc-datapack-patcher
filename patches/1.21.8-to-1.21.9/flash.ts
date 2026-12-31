import {
  type Command,
  type DataObject,
  isObject,
  isSameId,
  parseStructuredArgument,
} from '#patch-api';

/** The flash used to be white. */
const WHITE = [1, 1, 1, 1];

/** Fields that hold a particle. Biomes use `options`. */
const PARTICLE_FIELD = /particle$|^options$/i;

/** Adds the color to flash particles in fields of the given object. */
export function colorFlashIn(object: DataObject): void {
  for (const [field, particle] of Object.entries(object)) {
    if (!PARTICLE_FIELD.test(field) || !isObject(particle)) continue;
    if (isSameId(particle.type, 'flash')) particle.color ??= [...WHITE];
  }
}

/** `/particle flash` becomes `/particle flash{color:[1,1,1,1]}`. It had no other options. */
export function colorFlashInCommand({ args }: Command): void {
  const { head, data } = parseStructuredArgument(args[0] ?? '');
  if (isSameId(head, 'flash') && /^(?:\{\s*\})?$/.test(data)) {
    args[0] = `${head}{color:[${WHITE}]}`;
  }
}
