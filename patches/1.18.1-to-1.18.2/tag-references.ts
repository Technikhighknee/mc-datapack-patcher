import { type DataObject, isObject, isSameId } from '#patch-api';

const VEGETATION_PATCHES = ['vegetation_patch', 'waterlogged_vegetation_patch'];

/** Adds the `#` that block tags in the configuration of these features and processors now need. */
export function prefixBlockTags(object: DataObject): void {
  if (isSameId(object.processor_type, 'protected_blocks')) prefixTag(object, 'value');
  const { config } = object;
  if (!isObject(config)) return;
  if (isSameId(object.type, 'geode') && isObject(config.blocks)) {
    prefixTag(config.blocks, 'cannot_replace');
    prefixTag(config.blocks, 'invalid_blocks');
  }
  if (isSameId(object.type, 'root_system')) prefixTag(config, 'root_replaceable');
  if (VEGETATION_PATCHES.some((type) => isSameId(object.type, type))) {
    prefixTag(config, 'replaceable');
  }
}

export function prefixTag(object: DataObject, property: string): void {
  const tag = object[property];
  if (typeof tag === 'string' && !tag.startsWith('#')) object[property] = `#${tag}`;
}
