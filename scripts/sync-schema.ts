/**
 * Stores the structure of the data files of all versions in `data/schema.json`. Unlike the
 * official data, it is maintained by a third party. That is why it is never updated on its own:
 * review what an update changes in the results of the tests.
 *
 *   npm run schema:update
 */
import { writeFileSync } from 'node:fs';
import { compileSchema } from './lib/data-schema.ts';
import { SCHEMA_FILE } from './lib/paths.ts';
import { correctSchema } from './lib/schema-corrections.ts';

const SOURCE = 'https://raw.githubusercontent.com/SpyglassMC/vanilla-mcdoc/generated/symbols.json';

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`${SOURCE} responded with status ${response.status}`);
const schema = correctSchema(compileSchema(await response.json()));
writeFileSync(SCHEMA_FILE, `${JSON.stringify(schema)}\n`);
console.log(`Stored the schema of revision ${schema.revision}`);
