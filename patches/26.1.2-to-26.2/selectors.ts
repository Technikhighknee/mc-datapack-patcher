import { parseSelector, renderSelector, type SelectorOption, type Usage } from '#patch-api';

/**
 * An exact `type` or `team` can no longer follow other values, as in `@e[type=#undead,type=zombie]`.
 * It decides the result anyway, and a predicate checks the tags that were in front of it.
 */
export function keepExactOption(text: string, { createPredicate, report }: Usage): string {
  const selector = parseSelector(text);
  if (!selector) return text;
  let options = selector.options;
  const replace = (remove: SelectorOption[], add: SelectorOption[] = []) => {
    options = [...options.filter((option) => !remove.includes(option)), ...add];
  };

  const { team: teams = [], type: types = [] } = Object.groupBy(options, ({ name }) =>
    name === 'team' || name === 'type' ? name : 'other',
  );
  const team = teams.find(({ isNegated }) => !isNegated);
  if (team && teams.length > 1) {
    const excluded = teams.filter((option) => option !== team);
    if (excluded.some(({ value }) => value === team.value)) {
      report.warning(
        `This selector never finds anything, because it requires and excludes the team \`${team.value}\`.`,
      );
      // A tag that nobody can have keeps it that way.
      replace(excluded, [
        { name: 'tag', isNegated: false, value: '' },
        { name: 'tag', isNegated: false, value: 'datapack_patcher.nothing' },
      ]);
    } else replace(excluded);
  }

  const type = types.find(({ isNegated, value }) => !isNegated && !value.startsWith('#'));
  if (type && types.length > 1) {
    const tags = types.filter((option) => option !== type);
    const predicates = tags.map(({ isNegated, value }) => ({
      name: 'predicate',
      isNegated,
      value: createPredicate('has_type', {
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: { 'minecraft:entity_type': value },
      }),
    }));
    replace(tags, predicates);
  }
  return options === selector.options ? text : renderSelector({ ...selector, options });
}
