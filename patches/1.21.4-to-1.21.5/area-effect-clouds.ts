import { type Command, isSameId, type Reporter, withoutDefaultNamespace } from '#patch-api';

/**
 * A cloud without data used to disappear in the first tick, so it was often used as a temporary
 * marker. Now it never disappears.
 */
export function keepTemporaryClouds(command: Command, { report }: { report: Reporter }): void {
  const { args } = command;
  if (withoutDefaultNamespace(command.name) === 'summon') {
    // The data itself is completed together with the data of all other entities.
    if (isSameId(args[0], 'area_effect_cloud') && args.length === 4) args.push('{Duration:0}');
    else if (isSameId(args[0], 'area_effect_cloud') && args.length === 1) reportCloud(report);
    return;
  }
  const summon = args.indexOf('summon');
  if (summon >= 0 && isSameId(args[summon + 1], 'area_effect_cloud')) reportCloud(report);
}

function reportCloud(report: Reporter): void {
  report.unsupported(
    'An `area_effect_cloud` without `Duration` used to disappear immediately, but now it never does. Summon a `marker` and remove it with `/kill`, or set `Duration:0`.',
  );
}
