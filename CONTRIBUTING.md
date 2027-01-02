# Contribute a patch

A patch upgrades datapacks from one Minecraft release to the next. You only need to know what changed between these two versions. You do not need to know how the application works.

**Most patches only need files in their own directory, `patches/<source>-to-<target>/`.** You never have to register a patch, edit the README or touch a workflow. If you notice that the patcher lacks a general capability, adding it to the shared code is welcome, in the same pull request.

If you want to improve the application itself, read [Improve the application](#improve-the-application).

## 1. Find a missing transition

Look at the [open issues](https://github.com/Technikhighknee/mc-datapack-patcher/labels/missing-transition) or the [compatibility page](https://technikhighknee.github.io/mc-datapack-patcher/compatibility.html). A patch always connects two consecutive releases. You can also list the gaps yourself:

```sh
npm install
npm run patch:validate
```

## 2. Create the patch

```sh
npm run patch:new -- 1.21.4
```

This guide uses the existing patch [`1.21.4-to-1.21.5`](patches/1.21.4-to-1.21.5) as its example. Replace `1.21.4` with the source version of the transition that is missing.

This creates the directory for the transition that starts at the given version. The target version, the pack formats and the link to the official patch notes are filled in for you. Without a version, it selects the first missing transition.

```text
patches/1.21.4-to-1.21.5/
├── patch.ts                      metadata and transformations
└── fixtures/
    └── example/
        ├── input/                files before the upgrade
        ├── expected/             files after the upgrade
        └── expected-diagnostics.json    expected messages (optional)
```

## 3. Research the changes

Use authoritative sources, in this order:

1. The official patch notes from Mojang, especially the section about data pack versions.
2. The data of the game itself. The [data generator](https://minecraft.wiki/w/Tutorial:Running_the_data_generator) of the server writes all vanilla files, registries and commands. Compare the output of both versions.
3. The [Minecraft Wiki](https://minecraft.wiki) for explanations and examples.

Only changes that can break or alter an existing datapack are relevant. New optional features are not.

## 4. Describe the transformations

This is a complete patch:

```ts
import { applyChanges, components, definePatch, renameDirectories } from '#patch-api';

export default definePatch({
  summary: 'Renames the recipe directory and the fire resistance component.',
  packFormat: { from: 41, to: 48 },
  compatibility: 'partial',
  sources: [{ title: 'Patch notes (Mojang)', url: 'https://www.minecraft.net/...' }],
  limitations: ['Resource packs are not migrated.'],
  operations: [
    renameDirectories({ recipes: 'recipe' }),
    applyChanges([
      {
        title: 'Rename `fire_resistant` to `damage_resistant`',
        at: components(),
        updateComponents: (components) => {
          if (!components.has('fire_resistant')) return;
          components.set('fire_resistant', { types: '#minecraft:is_fire' });
          components.rename('fire_resistant', 'damage_resistant');
        },
      },
    ]),
  ],
});
```

`pack.mcmeta` is updated automatically. Operations run in the given order, so rename directories first and use the new names afterwards.

The [patch API](docs/patch-api.md) describes changes of data, item components and identifiers, and has operations for directories, JSON and commands. If none of them fits, write a custom operation. You can split a large patch into several files in its directory.

**Never lose information silently.** If something cannot be converted safely, leave it unchanged and report it with `report.unsupported(...)`. Tell the user what to do instead.

### If nothing changed

Some releases do not affect datapacks. An unchanged pack format does not prove that. Verify it and state how you did it:

```ts
import { defineUnchangedTransition } from '#patch-api';

export default defineUnchangedTransition({
  summary: 'A hotfix for server exploits. Datapacks are unaffected.',
  packFormat: { from: 48, to: 48 },
  sources: [{ title: 'Patch notes (Mojang)', url: 'https://www.minecraft.net/...' }],
  evidence: 'The generated vanilla data, registries and commands of both versions are identical.',
});
```

## 5. Add fixtures

A fixture is a small datapack before and after the upgrade. Create one directory per topic in `fixtures/`. It is discovered automatically.

- `input/` contains the original files.
- `expected/` contains **all** files after the upgrade, including unchanged ones. Leave it out if the upgrade must fail, for example because of a conflict.
- `expected-diagnostics.json` lists every message the patch reports. Each message only has to contain your text:

```json
[
  {
    "severity": "unsupported",
    "file": "data/example/function/main.mcfunction",
    "line": 3,
    "message": "was removed"
  }
]
```

You can leave out `pack.mcmeta`. JSON files are compared by content, so formatting does not matter. Use a namespace of your own in each fixture, because all fixtures are loaded together in the game.

Cover successful changes, similar-looking content that must not change, and constructs that are reported. Each `.test.ts` file in your directory runs as well if you need more than fixtures.

## 6. Test the patch

```sh
npm run patch:test 1.21.4-to-1.21.5
```

You can also load your fixtures with the official Minecraft servers. This finds mistakes that fixtures cannot find, such as a misunderstood format. It requires Java 25 or newer and that you accept the [Minecraft EULA](https://aka.ms/MinecraftEULA):

```sh
MINECRAFT_EULA=true npm run patch:server-test 1.21.4-to-1.21.5
```

## 7. Document the limits

Choose the compatibility honestly:

- `verified`: every documented breaking change is migrated or reported to the user.
- `partial`: some documented breaking changes are neither migrated nor reported. List them in `limitations`.

A partial patch is a valuable contribution. A patch that claims too much is not.

## 8. Open a pull request

Commit your patch directory and open a pull request. Automated checks validate the metadata, the version order, the pack formats and all tests.

After the review and merge, the website and its documentation include your patch automatically.

## Improve the application

Changes to the engine, the patch API, the website or the workflows are welcome. Read [the architecture](docs/architecture.md) first and run `npm run check` before you submit.

A patch should describe what changed in Minecraft. Code that is true for datapacks in general, such as how to find a data path or read a selector, belongs in `src/`, where every patch can use it. Shared code affects all patches, so add tests and explain every fixture that changes.
