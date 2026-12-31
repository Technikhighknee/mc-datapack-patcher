import { type DataValue, isObject, isSameId, type Reporter } from '#patch-api';

/** The content of the experiment is now always enabled, and the flag is unknown to the game. */
export function removeExperimentFlag(metadata: DataValue, report: Reporter): void {
  if (!isObject(metadata) || !isObject(metadata.features)) return;
  const { enabled } = metadata.features;
  if (!Array.isArray(enabled) || !enabled.some((flag) => isSameId(flag, 'update_1_20'))) return;
  const remaining = enabled.filter((flag) => !isSameId(flag, 'update_1_20'));
  if (remaining.length > 0) metadata.features.enabled = remaining;
  else delete metadata.features;
  report.warning(
    'The feature flag `update_1_20` was removed because its content is now part of the game. Review uses of this content: for example, `pottery_shard_archer` is now `archer_pottery_sherd`, and the pot property `shards` is now `sherds`.',
  );
}
