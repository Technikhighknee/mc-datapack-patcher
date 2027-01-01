import { type DataObject, isSameId } from '#patch-api';

/** The height at which every dimension with overworld effects used to show clouds. */
const DEFAULT_CLOUD_HEIGHT = 192;

/** Clouds used to depend on `effects`. Without the new field, a dimension has no clouds. */
export function keepClouds(dimensionType: DataObject): void {
  const { effects } = dimensionType;
  if (isSameId(effects, 'the_nether') || isSameId(effects, 'the_end')) return;
  dimensionType.cloud_height ??= DEFAULT_CLOUD_HEIGHT;
}
