# Minecraft Datapack Patcher

> May the update hell-hole finally stop.  
> Join in with me, because together we can move mountains. (no pun intended)

Upgrade Minecraft Java Edition datapacks to newer versions, in your browser.

**[Open the Datapack Patcher](https://technikhighknee.github.io/mc-datapack-patcher/)**

> [!WARNING]
> **Experimental software.** Version coverage is not the same as migration correctness. Passing tests only demonstrate the cases that have been tested. A conversion can still miss required changes, produce invalid data, or alter gameplay without detecting the problem.
>
> Keep your original datapack and review the migration report and changed files. Test the result in the target Minecraft version before relying on it in an important world or publishing it. Reproducible bug reports and real-world examples are welcome.

## The problem

Almost every Minecraft update changes the datapack format. Directories are renamed, commands get a new syntax, JSON files get a new structure. Every datapack developer then makes the same changes by hand.

For example, Minecraft 1.21 requires this:

```diff
- data/example/functions/start.mcfunction
+ data/example/function/start.mcfunction

- attribute @s generic.max_health modifier add 1-0-0-0-1 "Bonus" 4 add_value
+ attribute @s generic.max_health modifier add minecraft:00000001-0000-0000-0000-000000000001 4 add_value
```

This project collects these changes as reusable patches so that datapack developers can share migration work.

## How to use it

1. Open the [application](https://technikhighknee.github.io/mc-datapack-patcher/) and select your datapack as a ZIP file.
2. Check the original version and select the target version. If the pack format matches several versions, you decide.
3. Look at the patches that will be applied and their known limitations.
4. Upgrade the datapack and read the report.
5. Download the result and test it in the game.

A migration ends in one of three ways:

| Result | Meaning |
| --- | --- |
| Completed | All patches were applied and nothing was recognized as unsupported. |
| Manual work required | All patches were applied, but the report lists parts that you have to fix yourself. |
| Failed | A patch could not be applied safely. You get no output, only an explanation. |

The patcher aims to report constructs it cannot safely migrate. It cannot recognize every unsupported or incorrectly converted construct yet. A completed migration does not certify the result, so always test it.

## Mistakes that were already there

Newer versions of Minecraft often refuse to start a world because of a mistake that older versions ignored. If it is clear what to do, the patcher repairs such mistakes, for example a typing error in a name or a file that commands use but that does not exist. The report lists every repair, so you can check whether you meant something else.

## Your files stay on your computer

Your datapack is processed in your browser and never uploaded. There is no server, no account and no tracking. The website's security policy blocks connections to other servers. Your original file is not changed.

No AI is used to upgrade datapacks. The same input and the same patches always give the same result.

## Supported versions

This overview is generated from the patches in this repository. A covered transition means a patch exists, not that every possible datapack can be migrated correctly:

![Supported version transitions](https://technikhighknee.github.io/mc-datapack-patcher/compatibility.svg)

The [compatibility page](https://technikhighknee.github.io/mc-datapack-patcher/compatibility.html) documents every patch, its limitations and its sources. The same data is available as [JSON](https://technikhighknee.github.io/mc-datapack-patcher/compatibility.json).

## How it works

A patch upgrades a datapack from one Minecraft release to the next. To upgrade across several versions, the patcher applies all patches in between, in order:

```text
1.20.6  ──▶  1.21  ──▶  1.21.1  ──▶  1.21.2
       patch      patch         patch
```

There is only this one path. Nobody has to write a converter for every combination of versions, and a missing patch is never skipped.

Each patch is one directory in [`patches/`](patches) with its metadata, transformations and tests. Adding that directory is all it takes. The website, the documentation, the tests and the list of versions update themselves. Read [the architecture](docs/architecture.md) for details.

## Contribute

This project is maintained by its community. The maintainer takes care of the application and reviews contributions, but does not write a patch for every future Minecraft release. If you understand what changed between two versions, you can add the missing patch without knowing the rest of the code.

- [Contribution guide](CONTRIBUTING.md) with a complete example
- [Patch API reference](docs/patch-api.md)
- [Transitions that need a patch](https://github.com/Technikhighknee/mc-datapack-patcher/labels/missing-transition)
- [Prompt for AI agents](docs/ai-patch-prompt.md), which works with any coding agent

Did an upgrade go wrong, even though it was reported as successful? Choose "Report a problem with this upgrade" below the result. It prepares a GitHub issue and shows you its text first. File names and messages from your datapack are only included if you allow it.

## Development

You need [Node.js](https://nodejs.org) 24 or newer.

```sh
npm install
npm run dev      # start the website locally
npm run check    # run everything that a pull request has to pass
```

## Roadmap

- Show the differences of changed files before the download
- Suggest corrections for constructs that are currently only reported
- Check upgraded functions against the command tree of the target version
- Offer the engine as a command-line tool

## License

[MIT](LICENSE). This is not an official Minecraft product. It is not approved by or associated with Mojang or Microsoft.
