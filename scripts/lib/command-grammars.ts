import type { GrammarData, GrammarNode } from '../../src/formats/grammar/command-grammar.ts';

/** A node of the file `commands.json` that the official data generator writes. */
interface ReportNode {
  type: 'root' | 'literal' | 'argument';
  parser?: string;
  properties?: Record<string, unknown>;
  /** Since 26.4, the parser is next to its properties, and some of them have other names. */
  argument?: { type: string } & Record<string, unknown>;
  executable?: boolean;
  redirect?: string[];
  children?: Record<string, ReportNode>;
}

/** Parsers that only have another name in old versions. */
const RENAMED_PARSERS: Record<string, string> = {
  // Until 1.13.2. It always reads a compound, as in `summon` and `data merge`.
  'minecraft:nbt': 'minecraft:nbt_compound_tag',
};

/** Returns the properties of an argument in the form that they had before 26.4. */
function propertiesOf({ properties, argument }: ReportNode): Record<string, unknown> | undefined {
  if (!argument) return properties;
  const { type: _, players_only, single_result, multiple, ...others } = argument;
  const renamed = {
    ...others,
    ...(players_only === undefined ? {} : { type: players_only ? 'players' : 'entities' }),
    ...(single_result === undefined ? {} : { amount: single_result ? 'single' : 'multiple' }),
    ...(multiple === undefined ? {} : { amount: multiple ? 'multiple' : 'single' }),
  };
  return Object.keys(renamed).length > 0 ? renamed : undefined;
}

/**
 * Adds the command trees of further versions. Nodes that occur more than once, in any version,
 * are stored once.
 */
export function addGrammars(
  existing: GrammarData,
  reports: ReadonlyMap<string, unknown>,
): GrammarData {
  const nodes: GrammarNode[] = [...existing.nodes];
  const indexes = new Map(nodes.map((node, index) => [JSON.stringify(node), index]));

  const add = (node: ReportNode): number => {
    const children = Object.entries(node.children ?? {}).map(
      ([name, child]) => [name, add(child)] as const,
    );
    const parser = node.parser ?? node.argument?.type;
    const combined: GrammarNode = [
      node.type[0] as 'r' | 'l' | 'a',
      parser === undefined ? 0 : (RENAMED_PARSERS[parser] ?? parser),
      propertiesOf(node) ?? 0,
      node.executable ? 1 : 0,
      node.redirect?.[0] ?? 0,
      children,
    ];
    const key = JSON.stringify(combined);
    const existing = indexes.get(key);
    if (existing !== undefined) return existing;
    indexes.set(key, nodes.length);
    nodes.push(combined);
    return nodes.length - 1;
  };

  const versions = { ...existing.versions };
  for (const [version, report] of reports) versions[version] = add(report as ReportNode);
  return { nodes, versions };
}

/** One node per line, so that changes remain readable. */
export function renderGrammars({ nodes, versions }: GrammarData): string {
  const lines = nodes.map((node) => JSON.stringify(node)).join(',\n');
  return `{"nodes":[\n${lines}\n],\n"versions":${JSON.stringify(versions)}}\n`;
}
