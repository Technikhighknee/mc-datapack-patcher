import type { GrammarData, GrammarNode } from '../../src/formats/grammar/command-grammar.ts';

/** A node of the file `commands.json` that the official data generator writes. */
interface ReportNode {
  type: 'root' | 'literal' | 'argument';
  parser?: string;
  properties?: Record<string, unknown>;
  /** Since 26.4, the parser and its properties are nested. */
  argument?: { type: string; properties?: Record<string, unknown> };
  executable?: boolean;
  redirect?: string[];
  children?: Record<string, ReportNode>;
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
    const combined: GrammarNode = [
      node.type[0] as 'r' | 'l' | 'a',
      node.parser ?? node.argument?.type ?? 0,
      node.properties ?? node.argument?.properties ?? 0,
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
