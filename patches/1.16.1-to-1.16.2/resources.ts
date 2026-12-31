import { customOperation, type Operation } from '#patch-api';

/** Moves files that replace vanilla resources, so that they still replace them. */
export function moveOverrides(registry: string, ids: Record<string, string>): Operation {
  const title = `Follow renamed vanilla files in \`${registry}\``;
  return customOperation(title, (context) => {
    for (const file of context.resources(registry)) {
      const target = ids[file.id];
      if (!target) continue;
      const pathOf = (id: string) => `${registry}/${id.replace('minecraft:', '')}.json`;
      const destination = file.path.replace(pathOf(file.id), pathOf(target));
      if (context.exists(destination)) {
        context
          .reportAt(file.path)
          .warning(
            `Minecraft renamed \`${file.id}\` to \`${target}\`. The datapack contains both, so this file was kept but no longer replaces a vanilla file. Delete it if it is not needed.`,
          );
      } else {
        context.move(file.path, destination);
      }
    }
  });
}
