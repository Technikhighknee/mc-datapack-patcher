# Prompt: implement a version patch

This prompt works with any coding agent. Replace the two versions and give the agent access to the repository, a shell and the internet. A human must review the result before it is merged.

---

You are contributing one version patch to Minecraft Datapack Patcher. The patch upgrades Minecraft Java Edition datapacks from version `<SOURCE>` to version `<TARGET>`.

**Your patch lives in `patches/<SOURCE>-to-<TARGET>/`.** Discovery, documentation and tests work automatically, so most patches need no other file. Code in the patch describes what changed between the two versions. If you need something that is true for datapacks in general and the patch API lacks it, add it to `src/` with tests instead of writing it into the patch. If a construct cannot be converted, report it as unsupported and mention it in your summary.

Read these files first: `AGENTS.md`, `CONTRIBUTING.md`, `docs/patch-api.md`, and one existing patch in `patches/` with its fixtures.

## 1. Identify the versions

Run `npm install` and `npm run patch:new -- <SOURCE>`. The command takes the target version and both pack formats from official data. If the target is not `<TARGET>`, stop: a patch must connect consecutive releases.

## 2. Research

Collect the facts before you write code.

- Read the official patch notes that are linked in the generated `patch.ts`. Read the sections about data packs, commands, item components, tags, loot tables, predicates, recipes, advancements, world generation and entity data completely.
- Run the data generator of both official servers: `java -DbundlerMainClass=net.minecraft.data.Main -jar server.jar --server --reports`. Compare the vanilla data, `registries.json` and `commands.json`. Removed or renamed entries are breaking changes, even if the patch notes do not mention them.
- Use the Minecraft Wiki to understand details, not as the only source.

Your memory of Minecraft is not a source. Verify every name and structure.

## 3. List the relevant changes

Write down every change that can break or alter an existing datapack. For each one, decide:

- **Convert** it if there is one correct result.
- **Report** it if the correct result depends on the intention of the author.
- **Document** it as a limitation if you can neither convert nor detect it.

New optional features are not relevant. If nothing is relevant, use `defineUnchangedTransition` and state your evidence.

## 4. Implement

- Prefer the declarative operations. Use code where the change needs logic.
- Transform structures, not text. The word `food` can be a component, a tag or a chat message.
- Consider every place where a construct can occur: JSON files, command arguments, entity and block data in commands, selectors and macro lines.
- Assume that input can be wrong. Check types before you use a value.
- Reports tell the user what to do.

## 5. Add fixtures

Create one fixture per topic with realistic content:

- every conversion, with and without the `minecraft:` prefix
- similar content that must stay unchanged
- every construct that you report, with `expected-diagnostics.json`
- a conflict, if your patch moves files

Write the expected files from the official format, not by copying the output of your patch.

## 6. Document the limits

Fill in `limitations`. Use `partial` if a documented breaking change is neither converted nor reported. Use `verified` only if you checked every change on your list.

## 7. Validate

Run these commands and fix all problems:

```sh
npm run format
npm run patch:test <SOURCE>-to-<TARGET>
npm run check
```

If you can run Java and your user accepts the Minecraft EULA, also run:

```sh
MINECRAFT_EULA=true npm run patch:server-test <SOURCE>-to-<TARGET>
```

Never change a test only to make it pass.

## 8. Prepare the pull request

Check with `git status` that you only changed what you intended. Then summarize:

- the changes you converted, reported and documented as limitations
- the sources for each of them
- changes of shared code and why other patches benefit from them
- the commands you ran and their results
- everything you are unsure about

State clearly what you did not verify.
