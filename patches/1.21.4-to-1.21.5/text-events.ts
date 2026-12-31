import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  Literal,
  type Reporter,
  replaceProperties,
} from '#patch-api';
import { type Place, parseData, visitGameObjects } from './game-data.ts';
import { inlineText, inlineTextComponents, isSignPath } from './text-components.ts';

/** Converts `clickEvent` and `hoverEvent` of all text components in a value. */
export function convertTextEvents(value: DataValue, place: Place, report: Reporter): DataValue {
  const convertIn = (text: DataValue, isSign: boolean): DataValue =>
    visitGameObjects(text, false, (object) => {
      replaceEvent(object, 'clickEvent', 'click_event', (event) =>
        convertClickEvent(event, isSign, report),
      );
      replaceEvent(object, 'hoverEvent', 'hover_event', (event) =>
        convertHoverEvent(event, place, report),
      );
    });

  // Signs are visited first because they run commands differently from other text.
  const withSigns = visitGameObjects(value, false, (object) => {
    for (const side of ['front_text', 'back_text']) {
      if (object[side] !== undefined) object[side] = convertIn(object[side], true);
    }
  });
  return convertIn(withSigns, place.path !== undefined && isSignPath(place.path));
}

/**
 * Renames an event in place. The conversion returns `undefined` to remove the event, or the same
 * object to leave it unmigrated.
 */
function replaceEvent(
  text: DataObject,
  from: string,
  to: string,
  convert: (event: DataObject) => DataObject | undefined,
): void {
  const event = text[from];
  if (!isObject(event)) return;
  if (to in text) {
    // The author already supports both formats.
    delete text[from];
    return;
  }
  const converted = convert(event);
  if (converted === event) return;
  replaceProperties(
    text,
    Object.entries(text).map(([key, child]) => (key === from ? [to, converted] : [key, child])),
  );
}

function convertClickEvent(
  event: DataObject,
  isSign: boolean,
  report: Reporter,
): DataObject | undefined {
  const { action, value, ...rest } = event;
  if (value === undefined) return event;
  const text = value instanceof Literal ? value.text : String(value);
  switch (action) {
    case 'open_url':
      if (!isValidUrl(text)) {
        report.warning(
          `The click event with the invalid URL "${text}" was removed because it never worked and is now an error. Add a click event with an \`https://\` URL if you need it.`,
        );
        return undefined;
      }
      return { action, url: value, ...rest };
    case 'run_command':
    case 'suggest_command':
      if (hasDisallowedCharacter(text)) {
        report.unsupported(
          'Commands in click events must not contain `§` or control characters such as line breaks. Remove them.',
        );
      }
      if (action === 'run_command' && !isSign && !/^[/$]/.test(text)) {
        report.warning(
          `The click event "${text}" has no leading slash. It was not run as a command before, but now it is.`,
        );
      }
      return { action, command: value, ...rest };
    case 'change_page': {
      const page = parsePage(text);
      if (page === undefined) {
        report.warning(
          `The click event with the invalid page "${text}" was removed because it never worked and is now an error.`,
        );
        return undefined;
      }
      return { action, page, ...rest };
    }
    default:
      return { ...event }; // `copy_to_clipboard` did not change.
  }
}

function isValidUrl(url: string): boolean {
  if (url.includes('$(')) return true;
  return /^https?:\/\/(?:[^\s"<>\\^`{|}%]|%[0-9a-f]{2})+$/i.test(url);
}

function hasDisallowedCharacter(text: string): boolean {
  return [...text].some((character) => {
    const code = character.codePointAt(0)!;
    return character === '§' || code < 32 || code === 127;
  });
}

function parsePage(text: string): DataValue | undefined {
  if (/^\$\([A-Za-z0-9_]+\)$/.test(text)) return new Literal(text);
  const page = asNumber(new Literal(text));
  return page !== undefined && Number.isInteger(page) && page > 0 ? page : undefined;
}

function convertHoverEvent(event: DataObject, place: Place, report: Reporter): DataObject {
  const { action, contents, value, ...rest } = event;
  if (action === 'show_text') return { action, value: contents ?? value ?? '', ...rest };

  const details = contents ?? parseLegacyDetails(value, place, report);
  if (action === 'show_item') {
    if (typeof details === 'string') return { action, id: details, ...rest };
    if (isObject(details)) return { action, ...details, ...rest };
  }
  if (action === 'show_entity' && isObject(details)) {
    const { type, id, ...others } = details;
    return { action, id: type, uuid: id, ...others, ...rest };
  }
  report.unsupported(
    'This hover event cannot be converted. Rename it to `hover_event` and write the fields of `contents` directly into it.',
  );
  return event;
}

/** The old `value` held the item or entity as text inside of a text component. */
function parseLegacyDetails(
  value: DataValue | undefined,
  place: Place,
  report: Reporter,
): DataValue | undefined {
  const text = isObject(value) ? value.text : value;
  const details = typeof text === 'string' && text.startsWith('{') ? parseData(text) : undefined;
  if (!isObject(details)) return undefined;
  const nested: Place = { kind: 'other', mode: 'create', isFile: place.isFile };
  if (details.name !== undefined) details.name = inlineText(details.name, nested, report);
  return inlineTextComponents(details, nested, report);
}
