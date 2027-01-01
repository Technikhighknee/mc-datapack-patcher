import data from '../../../generated/command-grammars.json' with { type: 'json' };
import { selectorRulesOf } from '../../minecraft/selectors.ts';
import { ignoresCharacterAfterText, readsTextAsJson } from '../../minecraft/tolerances.ts';
import { CommandGrammar, type GrammarData } from './command-grammar.ts';

const { nodes, versions } = data as unknown as GrammarData;
const grammars = new Map<string, CommandGrammar>();

/**
 * The official grammar of a Minecraft version, or undefined for versions that do not exist.
 * Versions with the same rules share a grammar, so that it parses each command only once.
 */
export function grammarOf(version: string): CommandGrammar | undefined {
  const root = versions[version];
  if (root === undefined) return undefined;
  const rules = {
    isJson: readsTextAsJson(version),
    ignoresCharacterAfter: ignoresCharacterAfterText(version),
    selectors: selectorRulesOf(version),
  };
  const key = JSON.stringify([root, rules]);
  const grammar = grammars.get(key) ?? new CommandGrammar(nodes, root, rules);
  grammars.set(key, grammar);
  return grammar;
}
