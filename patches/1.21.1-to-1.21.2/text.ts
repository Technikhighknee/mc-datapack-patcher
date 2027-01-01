import { type DataObject, isValidSelector, type Usage } from '#patch-api';

/** The game showed nothing for an invalid selector, and now rejects the whole text. */
export function removeInvalidSelector(component: DataObject, { report }: Usage): void {
  const { selector } = component;
  if (typeof selector !== 'string' || selector.includes('$(')) return;
  if (isValidSelector(selector, '1.21.1')) return;
  delete component.selector;
  delete component.separator;
  if (component.type !== undefined) component.type = 'text';
  component.text = '';
  report.repaired(
    `\`${selector}\` is not a valid selector, so the game showed nothing in its place. Now it would reject the whole text, so this part is empty text. Correct the selector if names should appear.`,
  );
}
