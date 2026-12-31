import { type DataObject, type DataValue, isObject, isSameId } from '#patch-api';

/** The height at which every dimension with overworld effects used to show clouds. */
const DEFAULT_CLOUD_HEIGHT = 192;

/** Clouds used to depend on `effects`. Without the new field, a dimension has no clouds. */
export function keepClouds(dimensionType: DataValue | undefined): void {
  if (!isObject(dimensionType) || dimensionType.cloud_height !== undefined) return;
  const { effects } = dimensionType;
  if (isSameId(effects, 'the_nether') || isSameId(effects, 'the_end')) return;
  dimensionType.cloud_height = DEFAULT_CLOUD_HEIGHT;
}

/** Dimensions can contain their dimension type instead of referring to it. */
export function keepCloudsOfDimension(dimension: DataObject): void {
  if (isObject(dimension.generator)) keepClouds(dimension.type);
}
