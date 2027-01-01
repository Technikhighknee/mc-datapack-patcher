/**
 * The structure of the game's data, compiled from https://github.com/SpyglassMC/vanilla-mcdoc.
 * It describes every JSON file, item, block entity and entity of all versions.
 */
export type SchemaType = SchemaShape & {
  /** First version in which this type applies. */
  since?: string;
  /** First version in which this type no longer applies. */
  until?: string;
  /** The registry that a string refers to, e.g. `item`. */
  registry?: string;
  /**
   * Whether a string can name a tag instead of an entry. Tags start with `#`, except if they are
   * `implicit`.
   */
  tags?: 'allowed' | 'required' | 'implicit';
  /** Entries of the registry that are not allowed here, e.g. `air` for items. */
  excluded?: string[];
  /** What a string contains, if it is more than text. */
  holds?: StringContent;
};

export interface StringContent {
  format: 'command' | 'snbt' | 'data-path' | 'text-component' | 'selector' | 'block-predicate';
  /** The type of the SNBT, or of the data to which a data path belongs. */
  type?: SchemaType;
}

export type NumberSize = 'byte' | 'short' | 'int' | 'long' | 'float' | 'double';

type SchemaShape =
  | { kind: 'any' }
  | { kind: 'boolean' }
  | { kind: 'number'; size?: NumberSize; min?: number; max?: number }
  | { kind: 'string' }
  | { kind: 'literal'; value: string | number | boolean }
  | { kind: 'enum'; size?: NumberSize; values: (string | number)[] }
  | { kind: 'list'; item: SchemaType; min?: number; max?: number }
  | { kind: 'tuple'; items: SchemaType[] }
  | { kind: 'struct'; fields: SchemaField[] }
  | { kind: 'union'; members: SchemaType[] }
  | { kind: 'reference'; path: string }
  | { kind: 'template'; child: SchemaType; parameters: string[] }
  | { kind: 'concrete'; child: SchemaType; args: SchemaType[] }
  | { kind: 'dispatcher'; table: string; indices: SchemaIndex[] }
  | { kind: 'indexed'; child: SchemaType; indices: SchemaIndex[] };

/** A property, or the properties of another struct that are included (`spread`). */
export type SchemaField = { since?: string; until?: string } & (
  | { key: string | SchemaType; type: SchemaType; optional?: boolean }
  | { spread: SchemaType }
);

/** Selects an entry of a table: a fixed name, or a path to the value that holds the name. */
export type SchemaIndex = string | (string | { keyword: 'key' | 'parent' })[];

export interface SchemaData {
  /** The commit of the schema repository. */
  revision: string;
  types: Record<string, SchemaType>;
  /** Types that depend on an identifier, e.g. the data of each entity type. */
  tables: Record<string, Record<string, SchemaType>>;
}
