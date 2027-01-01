import data from '../../../generated/command-grammars.json' with { type: 'json' };
import { ignoresCharacterAfterText, readsTextAsJson } from '../../minecraft/tolerances.ts';
import { CommandGrammar, type GrammarData } from './command-grammar.ts';

const { nodes, versions } = data as unknown as GrammarData;
const grammars = new Map<string, CommandGrammar>();

/** The official grammar of a Minecraft version, or undefined for versions that do not exist. */
export function grammarOf(version: string): CommandGrammar | undefined {
  const root = versions[version];
  if (root === undefined) return undefined;
  const grammar =
    grammars.get(version) ??
    new CommandGrammar(nodes, root, {
      isJson: readsTextAsJson(version),
      ignoresCharacterAfter: ignoresCharacterAfterText(version),
    });
  grammars.set(version, grammar);
  return grammar;
}
