import { compareVersions } from '../../minecraft/versions.ts';
import type { CommandLocation } from '../../patch-api/operations/commands.ts';
import type { PatchContext } from '../../patch-api/patch-context.ts';
import type { MissingEntry } from './command-verifier.ts';

/** Commands that follow each other and only work if the same thing exists. */
interface Group {
  cause: string;
  lines: string[];
}

/** Marks a line that is part of another function now. No file contains this character. */
const MOVED = '\0';

/**
 * Keeps functions working that name something missing. Older versions only noticed it when such a
 * command ran, which then failed, but the rest of the function worked. Since then, the game does
 * not load the whole function.
 */
export class IsolatedCommands {
  private readonly version: string;
  /** By path and line of their first command. */
  private readonly groups = new Map<string, Group>();
  /** The group of the previous command of a file. */
  private current: { path: string; group: Group } | undefined;
  private readonly changed = new Set<string>();

  constructor(version: string) {
    this.version = version;
  }

  /** Has to be called for all commands first, in their order. */
  plan(body: string, { file, line, isNested }: CommandLocation, missing?: MissingEntry): void {
    if (line === undefined || isNested) return;
    const canMove =
      missing &&
      wasMissingBefore(missing) &&
      missing.reason !== 'missing' &&
      !/\breturn\b|\$\(/.test(body);
    if (!canMove) {
      this.current = undefined;
      return;
    }
    const { cause } = missing;
    if (this.current?.path === file.path && this.current.group.cause === cause) {
      this.current.group.lines.push(body);
      return;
    }
    const group = { cause, lines: [body] };
    this.current = { path: file.path, group };
    this.groups.set(`${file.path}#${line}`, group);
  }

  /** Returns what to write instead of the line. */
  replace(line: string, body: string, missing: MissingEntry, location: CommandLocation): string {
    const { file } = location;
    const group = this.groups.get(`${file.path}#${location.line}`);
    const canMove = missing.reason !== 'missing' && !/\breturn\b|\$\(/.test(body);
    if (canMove && !group) return MOVED;
    if (!group || group.lines.length === 1) {
      return isolateCommand(line, body, missing, location, this.version);
    }
    this.changed.add(file.path);
    location.report.repaired(
      `${describeReason(missing)} Since ${this.version}, the game does not load a function with such a command, so this command and the ${group.lines.length - 1} after it are in a function of their own now. As before, only they fail if something is not available. The log of the game then mentions the new function.`,
    );
    return `function ${location.createFunction(group.lines)}`;
  }

  removeMovedLines(context: PatchContext): void {
    for (const path of this.changed) {
      const text = context.readText(path);
      context.writeText(path, text.replace(/\0(?:\r\n|\r|\n|$)/g, ''));
    }
  }
}

/** `return` can run a command and fail since then. */
const FIRST_VERSION_WITH_RETURN_RUN = '1.20.3';

function isolateCommand(
  line: string,
  body: string,
  missing: MissingEntry,
  { report, createFunction }: CommandLocation,
  version: string,
): string {
  const { registry, id, reason, commandStart } = missing;
  const name = `${describeRegistry(registry, id)} \`${id}\``;
  const chainStart = body.slice(0, commandStart);
  const command = body.slice(commandStart);
  const canReturn = compareVersions(version, FIRST_VERSION_WITH_RETURN_RUN) >= 0;
  const rejection = `Since ${version}, the game does not load a function with such a command`;
  const replaceWith = (commands: string[]) => {
    const replaced = `${chainStart}function ${createFunction(commands)}`;
    return line.replace(/^(\s*)[\s\S]*$/, `$1${replaced.includes('$(') ? '$$' : ''}`) + replaced;
  };
  if (reason !== 'missing') {
    report.repaired(
      `${describeReason(missing)} ${rejection}, so the command is in a function of its own now. As before, only this command fails if the ${describeRegistry(registry, id)} is not available. The log of the game then mentions the new function.`,
    );
    return replaceWith([canReturn ? `return run ${command}` : command]);
  }
  const explanation = `The ${name} does not exist, so this command always failed. ${rejection}`;
  const advice = `To use the command, correct \`${id}\`.`;
  // Something may depend on the failure.
  if (canReturn && /\b(?:store|return)\b/.test(chainStart)) {
    report.repaired(
      `${explanation}, so it was replaced by a function that fails as well. ${advice}`,
    );
    return replaceWith([`# ${command}`, 'return fail']);
  }
  report.repaired(`${explanation}, so it is a comment now. ${advice}`);
  return `# ${line.trimStart()}`;
}

function describeReason({ registry, id, reason }: MissingEntry): string {
  const name = `${describeRegistry(registry, id)} \`${id}\``;
  return reason === 'external'
    ? `The ${name} is not part of this datapack.`
    : `The game does not load the ${name}, because its parent is missing.`;
}

/** A migration is only responsible for what existed in an older version. */
export function wasMissingBefore({ isKnown, isInLastCommand }: MissingEntry): boolean {
  return !isKnown && isInLastCommand;
}

export function describeRegistry(registry: string, id: string): string {
  const name = registry
    .replace(/^.*\//, '')
    .replace(/_type$/, '')
    .replaceAll('_', ' ');
  return id.startsWith('#') ? `${name} tag` : name;
}
