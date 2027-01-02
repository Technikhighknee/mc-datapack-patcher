# Architecture

One goal shapes this project: **a patch describes what changed in Minecraft, and the shared code knows how datapacks work.** Nobody has to register a version, update the website or edit a workflow, so most patches only add files in their own directory. If a patch needs a general capability that is missing, it belongs in `src/`, where every patch can use it.

```text
patches/            one directory per version transition
src/
├── formats/        JSON, SNBT, commands and function files
├── patch-api/      what patches use: definitions and operations
├── engine/         archives, metadata, patch collection, migration, reports
└── app/            the website
scripts/            tools for contributors and workflows
tests/              tests of everything except individual patches
```

Dependencies only point downwards in this list: `app` → `engine` → `patch-api` → `formats`. Patches only know `patch-api`. The engine knows neither the browser nor the website, and `npm run patch:validate` rejects patches with other imports.

## How a patch becomes available

The directory name `1.20.6-to-1.21` is the registration. It states the transition, so there is no second place that could contradict it.

- The website finds patches with `import.meta.glob` at build time ([`src/app/patches.ts`](../src/app/patches.ts)).
- Scripts and tests find them in the file system ([`scripts/lib/load-patches.ts`](../scripts/lib/load-patches.ts)).

Both create a `PatchCollection`, which rejects invalid metadata, conflicting patches and contradicting pack formats. It derives the versions, the order and the migration path. The compatibility page, `compatibility.json` and the image in the README are generated from it.

## How a migration runs

1. `readArchive` checks sizes, paths and checksums and extracts the ZIP file.
2. `PatchCollection.findPath` returns the patches between two versions, or nothing if one is missing.
3. For each patch, `migrateDatapack` creates a `Workspace` with a copy of the files. The operations change this copy.
4. The engine updates `pack.mcmeta` and compares the files before and after the patch.
5. If a patch reports an error or throws, the migration stops. The result then has no files, so a failed migration cannot be mistaken for a success.
6. `writeArchive` creates the new ZIP file. File order and timestamps are fixed, so the same input always gives the same bytes.

## Decisions

**Patches are code, not configuration.** Simple changes are declarative operations. Real updates also need logic, for example to split one component into three. A configuration language would become a bad programming language, so patches are TypeScript modules with a small API.

**Values keep their notation.** JavaScript cannot represent `1b` or 64-bit integers. The parsers keep such values as `Literal` objects. Text that did not change is never rewritten.

**Official data decides what exists.** The list of releases comes from Mojang's version manifest during the build. The command grammars, registries and vanilla files of every version come from the data generator of the official servers. They are stored in `data/` only to save time: `npm run releases` generates the data of a new release itself, so nobody has to update a list. Pull requests also compare the pack formats of all patches with the official servers.

**Every step is checked against the version it produces.** After each patch, the engine looks for values, references and commands that the target version cannot load (`verify-data.ts`, `verify-commands.ts`). A rejected command in a function becomes a comment and is reported, because the game would otherwise not load the whole function. Problems that the datapack had before are reported as such, and only new ones need manual work. What the patch already reported is not repeated. The structure of the data files comes from [vanilla-mcdoc](https://github.com/SpyglassMC/vanilla-mcdoc), which is maintained by the community and not by Mojang. It can be wrong, so its findings say "probably". If an official server contradicts it, add a correction with the evidence to `scripts/lib/schema-corrections.ts` and run `npm run schema:update`. Versions before 1.15 are not described well enough, so only their references are checked.

**Only what the source version uses is migrated.** Datapacks often contain directories and overlays for other versions. The original version ignores them, so they are kept inactive instead of becoming part of the migrated datapack. Files get the ending `.disabled`, and the report names them.

**Minecraft decides what is a mistake.** Old versions forgive much that newer ones do not. An incomplete command was skipped until 1.20.2, and since then it prevents the whole function from loading. Before the first patch, `prepare-content.ts` writes such content as the source version understands it, so patches never have to know about it. If only one correction is possible, it also repairs what the source version did not load, and says so. What each version forgives is in `tolerances.ts`. It was measured on the official servers: never add anything there because a specification or our own parser says so.

**What an old version ignored is repaired before a new version rejects it.** Newer versions refuse to start a world because of mistakes that had no effect before. The engine repairs them around each patch, so patches never have to. Each repair keeps what the source version did, or corrects something that could not have worked, and the report names it:

| File | Repairs |
| --- | --- |
| `repair-archive.ts` | Packs in a subfolder and an unreadable `pack.mcmeta` |
| `typing-errors.ts` | Names that do not exist if exactly one similar name does |
| `repair-mistakes.ts` | Optional properties, blocks, entities, biomes and structures that the game ignored if they did not exist |
| `repair-mistakes.ts` | Values outside of their limits, for which the game used a default until 26.1.2 |
| `broken-content.ts` | Missing files that commands use, and invalid files that would prevent the world from loading |
| `verify-commands.ts` | Commands that name something missing. The official command trees tell which versions look it up when they load a function |

The version in which the game became strict is part of each repair and was measured on the official servers.

**Removed vanilla tags stay available.** If a migrated datapack still uses a vanilla tag that the target version removed, the engine lets the datapack define it with its last entries. They come from the official data, so patches only describe tags with a successor.

**The patcher reports instead of guessing.** Several versions can share a pack format, so the user selects the version if the metadata is ambiguous. Constructs without a safe conversion stay unchanged and are reported.

**Overlays follow the game.** Each patch changes the main pack and the overlays that are active for its source version. Other overlays are written for other versions and stay as they are.

**The engine runs in a worker.** Large datapacks do not block the page. Every request has its own worker, which frees its memory afterwards.

**Few dependencies.** The website uses Preact for the interface and fflate for compression. The ZIP structure is read by our own code, because common libraries ignore checksums, duplicates and wrong sizes.

## Tests

| What | Where |
| --- | --- |
| Transformations of each patch | `patches/*/fixtures`, run by `tests/patch-fixtures.test.ts` |
| Complete datapacks across several versions | `tests/chains`, run by `tests/chains.test.ts` |
| Engine, formats, patch API and scripts | `tests/` |
| Loading in the official servers | `npm run patch:server-test` |
| Behavior before and after a migration | `npm run behavior:test` |
| Datapacks of other authors | `npm run corpus:test` |

The server test loads all fixtures before and after their migration with the matching Minecraft versions. It fails if the game reports a problem, does not enable a datapack or does not know a function. Fixtures that document unsupported constructs are not loaded. The summary of each workflow run lists them with the reason, and any other case that is not migrated completely is a failure. This proves that the files are valid, not that the datapack behaves the same.

The behavior test runs the datapacks in `tests/behavior` on both servers. Each one writes what it observes into the storage `behavior:result`, for example which items a loot table or a recipe returned, and the results have to be the same. To add a case, create a directory with a `case.json` and the original datapack in `input`. Every result should depend on something that a patch changes.

The corpus test migrates real datapacks. `tests/corpus/datapacks.json` only contains links, licenses and checksums: the datapacks are downloaded from their authors, stay in `.cache` and must not be committed. A problem after the migration counts if the original does not have it and the report does not mention it. Both versions also run for a few seconds and have to create the same objectives, score holders, teams and boss bars.

What these tests do not show:

- Nobody plays on the servers. What only players cause, such as most advancements, interfaces, movement and the view of a resource pack, is not observed.
- The corpus is a selection of openly licensed datapacks. That they load does not prove that they behave as before, and says little about other datapacks.
- Flat worlds are used. Generated terrain is only checked for errors while the data is loaded.

## Automation

| Workflow | Purpose |
| --- | --- |
| `pull-request.yml` | Runs all checks without access to secrets |
| `checks.yml` | The checks shared by pull requests and deployments |
| `deploy.yml` | Builds and publishes the website from the default branch |
| `minecraft-releases.yml` | Creates issues for missing transitions every day and closes resolved ones |
| `server-validation.yml` | Runs the server test and the behavior test if the repository variable `MINECRAFT_EULA` is `true` |
| `real-datapacks.yml` | Runs the corpus test every month and on demand, under the same condition |
