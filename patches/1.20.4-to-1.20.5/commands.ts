import {
  asNumber,
  type Command,
  Literal,
  type Usage,
  updateCommands,
  withoutDefaultNamespace,
} from '#patch-api';
import { STRONG_EFFECT_MESSAGE } from './effects.ts';
import { RENAMED_ITEMS } from './identifiers.ts';
import { convertParticleOptions, optionCount } from './particles.ts';
import { isMacro, stringifySnbt } from './snbt.ts';

const ATTRIBUTE_OPERATIONS: Record<string, string> = {
  add: 'add_value',
  multiply: 'add_multiplied_total',
  multiply_base: 'add_multiplied_base',
};

/** Words and options of commands that are not data of the game. */
export const convertCommands = updateCommands({
  title: 'Convert attribute operations, particle options, the slot `horse.armor` and statistics',
  commands: ['attribute', 'effect', 'item', 'loot', 'particle', 'scoreboard'],
  update: (command, location) =>
    convertCommand(command, { ...location, isPattern: false, hasFile: () => false, parents: [] }),
});

function convertCommand({ name, args }: Command, usage: Usage): void {
  switch (withoutDefaultNamespace(name)) {
    case 'attribute':
      if (args[2] === 'modifier' && args[3] === 'add') {
        const operation = args.at(-1)!;
        args[args.length - 1] = ATTRIBUTE_OPERATIONS[operation] ?? operation;
      }
      break;
    case 'effect':
      if (args[0] === 'give' && (asNumber(new Literal(args[4] ?? '')) ?? 0) > 127) {
        usage.report.unsupported(STRONG_EFFECT_MESSAGE);
      }
      break;
    case 'particle':
      convertParticleArguments(args, usage);
      break;
    case 'scoreboard':
      if (args[3]) args[3] = renameStatistic(args[3]);
      break;
    default:
      for (const [index, argument] of args.entries()) {
        if (argument === 'horse.armor') args[index] = 'armor.body';
      }
  }
}

/** `minecraft.used:minecraft.scute` */
function renameStatistic(criterion: string): string {
  return Object.entries(RENAMED_ITEMS).reduce(
    (text, [from, to]) => (text.endsWith(`:minecraft.${from}`) ? text.replace(from, to) : text),
    criterion,
  );
}

function convertParticleArguments(args: string[], usage: Usage): void {
  const [particle, ...rest] = args;
  if (particle === undefined || isMacro(new Literal(particle))) return;
  const id = withoutDefaultNamespace(particle);
  if (id === 'entity_effect' || id === 'ambient_entity_effect') {
    convertEffectParticle(args, id, usage);
    return;
  }
  if (id === 'gust_emitter' || id === 'gust_dust') {
    usage.report.unsupported(
      `The particle \`${id}\` was removed. Use \`gust_emitter_large\`, \`gust_emitter_small\` or \`small_gust\`.`,
    );
    return;
  }
  const count = optionCount(particle);
  const options = convertParticleOptions(particle, rest.slice(0, count), usage);
  if (options) args.splice(0, count + 1, particle + stringifySnbt(options));
}

/** Without a count, the offsets were the color and the speed was its brightness. */
function convertEffectParticle(args: string[], id: string, { report }: Usage): void {
  const [red, green, blue, speed, count] = args
    .slice(4, 9)
    .map((argument) => asNumber(new Literal(argument)));
  // With a count, the speed was multiplied with random numbers instead of the offsets.
  const isRandom = (count ?? 0) !== 0 && speed !== 0;
  const color = [red, green, blue].map((channel) =>
    isRandom ? 1 : Math.min(Math.max((channel ?? 0) * (speed ?? 0), 0), 1),
  );
  // The former ambient particle was the same with an opacity of 15 percent.
  const alpha = id === 'entity_effect' ? 1 : 0.15;
  const channels = [...color, alpha].map((channel) => {
    const text = String(Number(channel.toFixed(4)));
    return new Literal(text.includes('.') ? text : `${text}.0`);
  });
  args[0] = `entity_effect${stringifySnbt({ color: channels })}`;
  report.warning(
    isRandom
      ? 'These particles had random colors. Now one command can only create particles of a single color, so they are white. Repeat the command with other values of `color` for more colors.'
      : 'The color of this particle was taken from its offsets and speed. Check that it still looks the same.',
  );
}
