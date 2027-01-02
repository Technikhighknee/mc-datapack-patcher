import {
  asNumber,
  type Change,
  type DataObject,
  type DataValue,
  embedded,
  isObject,
  Literal,
  mapEmbeddedData,
  replaceProperties,
  type,
  type Usage,
} from '#patch-api';

const TEXT_CONTENT = ['text', 'translate', 'selector', 'score', 'keybind', 'nbt', 'extra'];

export const TEXT_CHANGES: Change[] = [
  {
    title: 'Text components are data instead of JSON inside of a string',
    at: embedded('text-component'),
    unwrap: readTextComponent,
    recognize: (text) => /^\s*[{[]/.test(text) && isTextComponent(parse(text)),
    mentions: [
      ...TEXT_CONTENT,
      'CustomName',
      'LastOutput',
      'custom_name',
      'item_name',
      'lore',
      'messages',
      'filtered_messages',
      'pages',
    ],
  },
  {
    title: 'Click and hover events are called `click_event` and `hover_event`',
    at: type('TextStyle'),
    update: convertEvents,
    mentions: ['clickEvent', 'hoverEvent'],
  },
  {
    // SNBT stores `true` as the number 1, which would be displayed.
    title: 'Boolean arguments of translated text are strings in commands',
    at: type('TextBase'),
    update: (text, { isFile }) => {
      if (isFile || !Array.isArray(text.with)) return;
      text.with = text.with.map((item) => (typeof item === 'boolean' ? String(item) : item));
    },
    mentions: ['with'],
  },
  {
    title: 'Translated text has no empty list of arguments',
    at: type('TextBase'),
    update: (text, { isPattern }) => {
      if (!isPattern && Array.isArray(text.with) && text.with.length === 0) delete text.with;
    },
    mentions: ['with'],
  },
];

function readTextComponent(text: string, { report }: Pick<Usage, 'report'>): DataValue {
  // A macro inserts JSON here, which is valid SNBT as well.
  if (isPlaceholder(text)) return new Literal(text);
  // The game accepted a single unquoted word as text. It keeps its meaning.
  if (!/^\s*[{["']/.test(text)) return text;
  const component = parse(text);
  if (component === undefined || containsNull(component)) {
    report.unsupported(
      `Text components are no longer JSON inside of a string, but this one cannot be read: ${text}. Write it as data, for example \`{text:"Hello"}\`.`,
    );
    return text;
  }
  return component;
}

function isPlaceholder(text: string): boolean {
  return /^\$\([A-Za-z0-9_]+\)$/.test(text);
}

/** Reads any JSON or SNBT, including plain strings. */
function parse(text: string): DataValue | undefined {
  let value: DataValue | undefined;
  mapEmbeddedData(`[${text.trim()}]`, (list) => {
    if (Array.isArray(list) && list.length === 1) value = list[0];
    return list;
  });
  return value;
}

function containsNull(value: DataValue): boolean {
  if (Array.isArray(value)) return value.some(containsNull);
  return value === null || (isObject(value) && Object.values(value).some((v) => containsNull(v!)));
}

function isTextComponent(value: DataValue | undefined): boolean {
  if (Array.isArray(value)) return value.some(isTextComponent);
  return isObject(value) && TEXT_CONTENT.some((property) => property in value);
}

function convertEvents(text: DataObject, usage: Usage): void {
  const isSign = usage.parents.some(({ types }) => types.includes('SignText'));
  replaceEvent(text, 'clickEvent', 'click_event', (event) =>
    convertClickEvent(event, isSign, usage),
  );
  replaceEvent(text, 'hoverEvent', 'hover_event', (event) => convertHoverEvent(event, usage));
}

/** Renames an event in place. The conversion returns `undefined` to remove the event. */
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
  replaceProperties(
    text,
    Object.entries(text).map(([key, child]) => (key === from ? [to, converted] : [key, child])),
  );
}

function convertClickEvent(
  event: DataObject,
  isSign: boolean,
  { report }: Usage,
): DataObject | undefined {
  const { action, value, ...rest } = event;
  if (value === undefined) return event;
  const text = value instanceof Literal ? value.text : String(value);
  switch (action) {
    case 'open_url':
      if (!isValidUrl(text)) {
        report.repaired(
          `The click event with the invalid URL "${text}" was removed because it never worked and is now an error. Add a click event with an \`https://\` URL if you need it.`,
        );
        return undefined;
      }
      return { action, url: value, ...rest };
    case 'run_command':
    case 'suggest_command': {
      // The game removed these characters when the player clicked. Now they are an error.
      const command = removeDisallowedCharacters(escapeInStrings(text));
      if (action === 'run_command' && !isSign && text !== '' && !/^[/$]/.test(text)) {
        report.warning(
          `The click event "${text}" has no leading slash. It was not run as a command before, but now it is.`,
        );
      }
      return { action, command: command === text ? value : command, ...rest };
    }
    case 'change_page': {
      const page = parsePage(text);
      if (page === undefined) {
        report.repaired(
          `The click event with the invalid page "${text}" was removed because it never worked and is now an error.`,
        );
        return undefined;
      }
      return { action, page, ...rest };
    }
    default:
      return event; // `copy_to_clipboard` did not change.
  }
}

function isValidUrl(url: string): boolean {
  if (url.includes('$(')) return true;
  return /^https?:\/\/(?:[^\s"<>\\^`{|}%]|%[0-9a-f]{2})+$/i.test(url);
}

/** Strings inside a command can contain the same characters as escape sequences. */
function escapeInStrings(command: string): string {
  return command.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g, (string) =>
    [...string]
      .map((character) =>
        isDisallowed(character)
          ? `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`
          : character,
      )
      .join(''),
  );
}

function removeDisallowedCharacters(command: string): string {
  return [...command].filter((character) => !isDisallowed(character)).join('');
}

function isDisallowed(character: string): boolean {
  const code = character.codePointAt(0)!;
  return character === '§' || code < 32 || code === 127;
}

function parsePage(text: string): DataValue | undefined {
  if (isPlaceholder(text)) return new Literal(text);
  const page = asNumber(new Literal(text));
  return page !== undefined && Number.isInteger(page) && page > 0 ? page : undefined;
}

function convertHoverEvent(event: DataObject, usage: Usage): DataObject {
  const { action, contents, value, ...rest } = event;
  if (action === 'show_text') return { action, value: contents ?? value ?? '', ...rest };

  const details = contents ?? parseLegacyDetails(value, usage);
  if (action === 'show_item') {
    if (typeof details === 'string') return { action, id: details, ...rest };
    if (isObject(details)) return { action, ...details, ...rest };
  }
  if (action === 'show_entity' && isObject(details)) {
    const { type, id, ...others } = details;
    return { action, id: type, uuid: id, ...others, ...rest };
  }
  usage.report.unsupported(
    'This hover event cannot be converted. Rename it to `hover_event` and write the fields of `contents` directly into it.',
  );
  return event;
}

/** The old `value` held the item or entity as text inside of a text component. */
function parseLegacyDetails(value: DataValue | undefined, usage: Usage): DataValue | undefined {
  const text = isObject(value) ? value.text : value;
  const details = typeof text === 'string' && text.startsWith('{') ? parse(text) : undefined;
  if (!isObject(details)) return undefined;
  if (typeof details.name === 'string') details.name = readTextComponent(details.name, usage);
  return details;
}
