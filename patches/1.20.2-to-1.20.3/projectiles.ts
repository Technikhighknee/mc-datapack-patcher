import {
  type Command,
  type DataObject,
  isObject,
  isSameId,
  mapEmbeddedData,
  type Reporter,
  renameKey,
  visitObjects,
} from '#patch-api';
import { mapDataPaths } from './data-paths.ts';

/** Renames `Trident` to `item`, and `Fuse` to `fuse` for primed TNT. Creepers still use `Fuse`. */
export function convertProjectileData(command: Command, report: Reporter): void {
  const summoned = command.name === 'summon' ? command.args[0] : undefined;
  const selector = command.name === 'data' && command.args[1] === 'entity' ? command.args[2] : '';
  const target = summoned ?? (selector && selectedType(selector));

  command.args = command.args.map((argument) => {
    const type = argument.startsWith('@') ? selectedType(argument) : target;
    return mapEmbeddedData(argument, (value) =>
      visitObjects(value, (object) => {
        const isOutermost = object === value;
        const objectType = isOutermost && type ? type : object.id;
        if (isObject(object.Trident)) rename(object, 'Trident', 'item');
        if (object.Fuse === undefined) return;
        if (isSameId(objectType, 'tnt')) rename(object, 'Fuse', 'fuse');
        else if (isOutermost && !type && command.name !== 'summon') reportUnknownFuse(report);
      }),
    );
  });

  mapDataPaths(command, (path, kind) => {
    if (kind !== 'entity') return path;
    if (/^Trident(?=[.{]|$)/.test(path)) return path.replace('Trident', 'item');
    if (path !== 'Fuse') return path;
    const type = selectedType(command.args[command.args.indexOf(path) - 1] ?? '');
    if (isSameId(type, 'tnt')) return 'fuse';
    if (!type) reportUnknownFuse(report);
    return path;
  });
}

function rename(object: DataObject, from: string, to: string): void {
  if (object[to] === undefined) renameKey(object, from, to);
}

function selectedType(selector: string): string | undefined {
  return /[[,]\s*type\s*=\s*([a-z_:]+)/.exec(selector)?.[1];
}

function reportUnknownFuse(report: Reporter): void {
  report.warning(
    'If this entity is primed TNT, rename `Fuse` to `fuse`. Creepers still use `Fuse`.',
  );
}
