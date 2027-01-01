import data from '../../../generated/command-grammars.json' with { type: 'json' };
import { CommandGrammar, type GrammarData } from './command-grammar.ts';

const { nodes, versions } = data as unknown as GrammarData;
const grammars = new Map<string, CommandGrammar>();

/** The official grammar of a Minecraft version, or undefined for versions that do not exist. */
export function grammarOf(version: string): CommandGrammar | undefined {
  const root = versions[version];
  if (root === undefined) return undefined;
  const grammar = grammars.get(version) ?? new CommandGrammar(nodes, root);
  grammars.set(version, grammar);
  return grammar;
}
