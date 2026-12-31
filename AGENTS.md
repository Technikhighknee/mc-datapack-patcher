# Instructions for coding agents

Minecraft Datapack Patcher upgrades datapacks with a chain of independent version patches. Read this file before you change anything.

## Which task do you have?

**Add or change a version patch.** Follow [docs/ai-patch-prompt.md](docs/ai-patch-prompt.md). Only change files in `patches/<source>-to-<target>/`. If you think that you have to change another file, stop and explain why instead.

**Change the application.** Read [docs/architecture.md](docs/architecture.md). Do not change patches in the same pull request unless the task requires it.

## Commands

| Command | Purpose |
| --- | --- |
| `npm install` | Install dependencies (Node.js 24 or newer) |
| `npm run patch:new -- <source>` | Create a patch for a missing transition |
| `npm run patch:test <patch>` | Validate and test one patch |
| `npm run format` | Format and lint |
| `npm run check` | Run all checks of a pull request |

## Rules

- Never invent Minecraft changes. Every transformation needs an authoritative source or a difference in the generated game data.
- Never claim more than you verified. Do not mark a patch as `verified` to make it look complete.
- Never drop information silently. Report what cannot be converted with `report.unsupported`.
- Never weaken or delete a test to make it pass.
- Patches are deterministic: no random values, no current time, no network access.
- Patches only import from `#patch-api` and from their own directory.
- Do not add a dependency for a patch.
- Do not maintain lists of versions or patches by hand. They are generated.
- Write code, comments and documentation in English.

## Conventions

- TypeScript without syntax that requires compilation (no enums, no parameter properties), because Node.js runs the files directly. Imports include the `.ts` extension.
- Names say what something does. Comments explain why, not what.
- Messages for users are complete sentences that say what to do next.
