import data from '../../../data/schema.json' with { type: 'json' };
import { DataSchema } from './data-schema.ts';
import type { SchemaData } from './schema-types.ts';

const schemas = new Map<string, DataSchema>();

/** The structure of the data of a Minecraft version. */
export function schemaOf(version: string): DataSchema {
  const schema = schemas.get(version) ?? new DataSchema(data as unknown as SchemaData, version);
  schemas.set(version, schema);
  return schema;
}
