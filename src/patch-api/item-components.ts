import type { DataObject, DataValue } from '../formats/data.ts';
import { replaceProperties } from '../formats/data.ts';
import { withNamespace } from './identifiers.ts';

export interface ComponentEntry {
  /** The component as written by the author, e.g. `food`, `minecraft:food` or `!food`. */
  key: string;
  value: DataValue;
}

/**
 * The components of an item stack, independent of whether they were written as JSON, SNBT or
 * command syntax. Identifiers may be given with or without the `minecraft` namespace.
 */
export class ItemComponents {
  private entries: ComponentEntry[];

  constructor(entries: ComponentEntry[]) {
    this.entries = entries;
  }

  static fromObject(object: DataObject): ItemComponents {
    return new ItemComponents(
      Object.entries(object).flatMap(([key, value]) =>
        value === undefined ? [] : [{ key, value }],
      ),
    );
  }

  writeTo(object: DataObject): void {
    replaceProperties(
      object,
      this.entries.map((entry) => [entry.key, entry.value]),
    );
  }

  toEntries(): readonly ComponentEntry[] {
    return this.entries;
  }

  /** Whether the component is set or explicitly removed (`!food`). */
  mentions(id: string): boolean {
    return this.entries.some((entry) => normalize(entry.key.replace(/^!/, '')) === normalize(id));
  }

  has(id: string): boolean {
    return this.find(id) !== undefined;
  }

  get(id: string): DataValue | undefined {
    return this.find(id)?.value;
  }

  set(id: string, value: DataValue): void {
    const entry = this.find(id);
    if (entry) entry.value = value;
    else this.entries.push({ key: withNamespace(id), value });
  }

  delete(id: string): void {
    this.entries = this.entries.filter((entry) => normalize(entry.key) !== normalize(id));
  }

  /** Marks a default component of the item as removed, like `!food` in a command. */
  markRemoved(id: string): void {
    this.delete(id);
    if (!this.has(`!${id}`)) this.entries.push({ key: `!${withNamespace(id)}`, value: {} });
  }

  /** Renames a component, including its removal form: `!old` becomes `!new`. */
  rename(from: string, to: string): void {
    for (const entry of this.entries) {
      const removal = entry.key.startsWith('!') ? '!' : '';
      if (normalize(entry.key.slice(removal.length)) !== normalize(from)) continue;
      entry.key = removal + withNamespace(to);
    }
  }

  private find(id: string): ComponentEntry | undefined {
    return this.entries.find((entry) => normalize(entry.key) === normalize(id));
  }
}

function normalize(id: string): string {
  return id.startsWith('!') ? `!${withNamespace(id.slice(1))}` : withNamespace(id);
}
