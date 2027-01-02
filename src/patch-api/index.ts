/**
 * The public API for version patches. Patches import from `#patch-api` and nothing else.
 * See docs/patch-api.md.
 */
export { Command, parseCommandLine, renderCommandLine } from '../formats/command.ts';
export {
  asIntegerList,
  asNumber,
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  isTrue,
  Literal,
  orderProperties,
  renameKey,
  replaceProperties,
  visitObjects,
} from '../formats/data.ts';
export { mapFunctionCommands } from '../formats/function-file.ts';
export { isSnbt, stringifySnbt } from '../formats/snbt.ts';
export { unwrapNumberProvider } from '../minecraft/number-providers.ts';
export {
  isValidSelector,
  parseSelector,
  renderSelector,
  type Selector,
  type SelectorOption,
} from '../minecraft/selectors.ts';
export {
  addPlayerLocation,
  checkEntity,
  LOCATION_TRIGGERS,
  moveLocationToPlayer,
  splitCriteria,
} from './advancements.ts';
export { blockEntityOf } from './block-entities.ts';
export {
  applyChanges,
  argument,
  type Change,
  component,
  components,
  embedded,
  entity,
  item,
  type Place,
  reference,
  tolerated,
  type,
} from './changes/change.ts';
export type {
  KnownPath,
  MovedEntry,
  Successors,
  TextFormat,
  Usage,
  ValueChange,
} from './changes/typed-editor.ts';
export {
  mapEmbeddedData,
  parseStructuredArgument,
  renderStructuredArgument,
} from './command-argument.ts';
export { type StoringCommand, splitAtStore } from './execute-store.ts';
export type { CreateFunction, CreatePredicate } from './generated-files.ts';
export { type CreateTag, checksum, defineTag } from './generated-tags.ts';
export {
  createIdMapper,
  isKnownId,
  isSameId,
  withNamespace,
  withoutDefaultNamespace,
} from './identifiers.ts';
export { ItemComponents } from './item-components.ts';
export { type CommandLocation, updateCommandData, updateCommands } from './operations/commands.ts';
export { customOperation } from './operations/custom.ts';
export { type EntityWrites, redirectEntityWrites } from './operations/entity-writes.ts';
export { renameIdentifiers } from './operations/identifiers.ts';
export { moveInlineContent } from './operations/inline-content.ts';
export { updateItemComponent } from './operations/item-components.ts';
export { renameProperty, updateJson, updateObjects } from './operations/json.ts';
export {
  reportCommands,
  reportObjects,
  reportRemovedFeatureFlag,
  reportRemovedTags,
} from './operations/reporting.ts';
export { moveResources, renameDirectories } from './operations/resources.ts';
export type { PatchContext, Reporter, ResourceFile } from './patch-context.ts';
export {
  type Compatibility,
  definePatch,
  defineUnchangedTransition,
  type Operation,
  type PackFormat,
  type PatchDefinition,
  type Source,
} from './patch-definition.ts';
