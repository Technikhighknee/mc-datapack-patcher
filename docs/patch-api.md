# Patch API

Patches import everything from `#patch-api`. They must not import the engine or other patches.

- [Describe changes](#describe-changes)
- [Choose an operation](#choose-an-operation)
- [Files](#files)
- [JSON](#json)
- [Commands](#commands)
- [Item components](#item-components)
- [Identifiers](#identifiers)
- [Report what cannot be migrated](#report-what-cannot-be-migrated)
- [Custom operations](#custom-operations)
- [Values](#values)

## Describe changes

State what changed in Minecraft, and the shared code finds every place where a datapack uses it. This is the preferred way to write a patch.

```ts
applyChanges([
  {
    title: 'Area effect clouds store their particle in `custom_particle`',
    at: entity('area_effect_cloud'),
    rename: { Particle: 'custom_particle' },
  },
  {
    title: 'Some sounds were renamed',
    at: reference('sound_event'),
    rename: { 'block.sand.wind': 'block.dry_grass.ambient' },
  },
]);
```

The first change is applied to `summon`, `data`, selectors, passengers, spawn eggs, predicates, data paths, text components and commands inside of them. Data of the author, such as `custom_data` and storages, stays the same.

| `at` | Meaning |
| --- | --- |
| `entity('creeper')` | The data of an entity |
| `component('food')` | The value of an item component, if it is an object |
| `components()` | All components of an item together. Use `updateComponents` or `values` |
| `type('DimensionType')` | Any other object, by its name in [vanilla-mcdoc](https://github.com/SpyglassMC/vanilla-mcdoc). `npm run patch:validate` tells if the source version does not have it |
| `reference('sound_event')` | Identifiers of a registry. Use `tags/block` for tags |
| `item()` | The `tag` of any item, before it became components in 1.20.5 |
| `argument('item_predicate')` | Command arguments whose syntax changed, by the name of their parser |
| `argument('selector')` | Selectors such as `@e[type=pig]`, in commands and in text components |
| `embedded('text-component')` | Strings with other content, such as JSON text in `CustomName`. Use `unwrap` |
| `tolerated('boolean')` | Values in JSON files that only older versions accept, such as `"true"`. They are corrected |

| Property | Meaning |
| --- | --- |
| `rename` | New names of properties, identifiers or fixed values such as `killer` in `EntityTarget`. Files that replace a renamed entry of the game move with it |
| `merged` | Identifiers that were merged into existing ones, such as the biome `desert_hills` into `desert`. Files that replace the old entry stay, because they do not describe the other one |
| `becomes` | Identifiers that became several ones, such as `boat`. Lists get all of them, selectors and predicates a tag. Where only one is possible, `update` of the object around it chooses, or the author. If the old identifier is one of them, it stays there, so describe conditions for it, too. With `difference`, it also explains what an entry without an equal replacement changes |
| `narrowed` | Tags that lost entries, with their previous content, which is what the datapack means. One `#tag` of the game replaces the reference, several entries get a new tag |
| `difference` | What is different although an identifier was renamed, if the new one is only the closest replacement |
| `removed` | Identifiers without a replacement, with advice for the author |
| `values` | Properties whose values changed, such as numbers that became identifiers. `convert` is also used for `data modify ... set value`. Commands that read the value are reported with `advice`. With `path`, they read the value there instead, e.g. in `floats[0]`. If it is in a list, `numberType` tells which numbers the list contains. With `isStructure`, paths into the value follow as well |
| `update` | Changes an object in any other way. `isPattern` tells that it is only compared, as in `@e[nbt={...}]`, `isPartial` that it is merged into existing data, and `parents` what surrounds it |
| `replace` | Returns what replaces a value of the type. It also gets lists, numbers and text, and can return them. Undefined removes the property. It runs last, and paths into the value do not follow |
| `updateComponents` | Like `update` for `components()`, for changes that move data from one component to another |
| `split` | Like `update` for entries of a list that can disappear or become several ones |
| `paths` | New paths that `update` cannot tell, or advice if there is none. See [lists that became properties](#lists-that-became-properties) |
| `unwrap` | Returns the content of an `embedded` string, if the game stores it as data now |
| `recognize` | Whether text in data of the author looks like such a string. It is converted with a warning |
| `ifUnknown` | What to tell about properties in command storages whose content is not known |
| `rewrite` | Changes the syntax of an argument. Its content was already converted |
| `replaced` | Properties that `update` replaces, with advice for commands that address them on their own |
| `mentions` | Names without which `update` has nothing to do. Paths of other properties stay the same, and the migration is faster |
| `noteForPaths` | A warning for commands that use a renamed property on its own |

`update` also tells the new paths and values in commands, so describe only how the object changes:

```ts
{
  title: 'The repair cost is a component',
  at: item(),
  update: (tag) => {
    // { RepairCost: 3 } becomes { 'minecraft:repair_cost': 3 }
    renameKey(tag, 'RepairCost', 'minecraft:repair_cost');
  },
}
```

Commands write the type of an entity separately from its data, but `update` sees both: `summon boat ~ ~ ~ {Type:"spruce"}` and `@e[type=boat,nbt={Type:"spruce"}]` are both `{id:"boat",Type:"spruce"}`. If the update changes the `id`, the type in the command changes. Data that an entity of `execute summon` needs now is merged into it by a generated function.

If several entries have to become a single reference, `createTag('item', ['#minecraft:planks', 'minecraft:stick'])` adds a tag to the datapack and returns `#datapack_patcher:any_planks_or_stick`. Changes get it with their usage, other operations with the location.

For `data get entity @s SelectedItem.tag.RepairCost`, the change is tried on `{RepairCost:$(example)}`. Where the placeholder ends up is the new path. Values of `data modify ... set value` are converted in the same way. `update` therefore has to keep values that are placeholders, which it needs for macros anyway.

### Lists that became properties

If a list with a fixed length became separate properties, state where its entries are:

```ts
paths: { HandItems: { entries: ['equipment.mainhand', 'equipment.offhand'] } },
```

`HandItems[0].id` becomes `equipment.mainhand.id`. A command that copies the whole list becomes a generated function that copies every entry, so storages of the author keep their structure. `emptyEntry` tells what the list contained where there is no property now, `{}` by default.

Other cases that `paths` describes:

| Property | Meaning |
| --- | --- |
| `parts` | The object was split, and these are all its parts. Commands that remove, test or write it do so with every part |
| `candidates` | The new path depends on something that commands do not tell, such as the item. Commands that read, remove or test the data try every path |
| `isGone` | Nothing replaces the data. Only commands that read or write it are reported |
| `difference` | What the author should know although there is a new path |
| `advice` | What the author can do if there is no new path |

If a list still exists but lost some entries, describe them with `movedEntries`:

```ts
paths: {
  Inventory: {
    movedEntries: [
      {
        path: 'equipment.head',
        identity: { Slot: new Literal('103b') },
        canMatch: ({ id }) => id === undefined || String(id).endsWith('_helmet'),
      },
    ],
  },
},
```

Copies then append the entries with their old identity, and tests such as `@s[nbt={Inventory:[{id:"iron_helmet"}]}]` become a generated predicate that looks in all places.

### More than one command

Sometimes one command is not enough. `usage.runFirst('data remove entity @s equipment.head')` runs a command before the one that contains the data. `@s` stands for the changed entity, or for the position of the changed block. It returns `false` if that is impossible, for example because the result of the command is stored. `runFirst` is undefined if the data is not written by such a command. `usage.hasFile('worldgen/configured_feature', 'kelp')` tells whether the datapack replaces a file of the game. `usage.kindOfShownData(component)` tells whether a text component with `nbt` shows `'text'` or something `'other'`, from the data of the game and all commands that write to storages and custom data. `usage.createFunction` and `usage.createPredicate` add files and return their identifiers. Generated files are in the namespace `datapack_patcher`. The commands of a generated function can contain placeholders such as `$(size)`: what `createFunction` returns passes them on.

### Conditions for changes

State independent changes separately: if `update` reports an object as unsupported, the other parts of the same change are not applied to it.

Use `isA('ArmorStand')` of the usage if a default only applies to one of several types.

All changes describe the **source** version and are applied together, from the inside to the outside. Some commands do not tell what they belong to, such as `data merge entity @s {...}`. Then the properties decide: only area effect clouds have a `Particle`. If several entities are possible and not all of them changed, the author gets a report instead of a guess.

`@s` in a function is whatever calls it: if the only caller is `execute as @e[type=tnt] run function a:b`, `@s` is primed TNT in `a:b` and in the functions that it calls. In the same way, `summon tnt ~ ~ ~ {Tags:["bomb"]}` tells what `@e[tag=bomb]` selects. If command blocks or unknown entities call the function as well, nothing is assumed.

The content of command storages is known if it was copied: after `data modify storage a:b temp set from entity @s`, `temp` has the format of an entity everywhere in the datapack. This also works for chains of copies, for data that is copied back and for items that commands write into a storage. Paths such as `x.tag.Enchantments` tell that `x` is an item.

## Choose an operation

Use these operations for everything that is not a change of data or identifiers.


| Change in Minecraft | Operation |
| --- | --- |
| A registry directory was renamed | `renameDirectories` |
| Content can or should no longer be inline | `moveInlineContent` |
| Single resources moved | `moveResources` |
| A JSON property was renamed | `renameProperty` |
| JSON objects of a certain type changed | `updateObjects` |
| A whole JSON file changed its structure | `updateJson` |
| A command changed its syntax | `updateCommands` |
| Entity or block data in commands changed | `updateCommandData` |
| An item component changed | `updateItemComponent` |
| A property of entities now has to be calculated | `redirectEntityWrites` |
| Identifiers of a registry were renamed | `renameIdentifiers` |
| A vanilla tag was removed | Nothing. If the datapack still uses it after the patch, it gets a file that defines it with its last entries |
| A feature flag was removed | `reportRemovedFeatureFlag` |
| Something has no equivalent | `reportCommands`, `reportObjects` |
| Anything else | `customOperation` |

The engine takes care of `pack.mcmeta`, overlays, parsing, formatting, conflicts and the list of changed files. A file whose content does not change keeps its exact formatting.

The `title` of an operation appears in the public documentation. Mark code with backticks.

## Files

```ts
renameDirectories({ recipes: 'recipe', 'tags/items': 'tags/item' });
moveResources('loot_table', { 'minecraft:old': 'minecraft:new/location' });
```

Directories are relative to a namespace, so `recipes` means `data/<namespace>/recipes`. If a different file already exists at the destination, the migration fails with an explanation.

## JSON

`in` selects registry directories, for example `'recipe'`, `'worldgen/biome'` or a list. `undefined` selects all JSON files.

```ts
// Every matching object at any depth. The namespace in `where` is optional.
updateObjects({
  title: 'Rename the `looting_enchant` function',
  in: ['loot_table', 'item_modifier'],
  where: { function: 'minecraft:looting_enchant' },
  update: (lootFunction, { report }) => {
    lootFunction.function = 'minecraft:enchanted_count_increase';
    lootFunction.enchantment = 'minecraft:looting';
  },
});

renameProperty({ in: 'trim_material', from: 'override_armor_materials', to: 'override_armor_assets' });

// The whole document. Return a value to replace it.
updateJson({
  title: 'Convert carvers to a list',
  in: 'worldgen/biome',
  update: (biome) => {
    if (isObject(biome) && isObject(biome.carvers)) {
      biome.carvers = Object.values(biome.carvers).flat();
    }
  },
});
```

## Commands

`updateCommands` visits every command in every function, including those after `execute ... run`, in macro lines, in command blocks and in click events. Arguments are already split correctly:

```ts
// attribute @s max_health modifier add <uuid> <name> 4 add_value
updateCommands({
  title: 'Remove the modifier name',
  commands: 'attribute',
  update: (command, { report }) => {
    if (command.args[2] === 'modifier' && command.args[3] === 'add') command.args.splice(5, 1);
  },
});
```

`updateCommandData` visits every compound in commands: entity data, block data, item data and `nbt=` in selectors.

```ts
updateCommandData({
  title: 'Rename `Lock` to `lock`',
  commands: ['setblock', 'data'],
  update: (compound) => void renameKey(compound, 'Lock', 'lock'),
});
```

For arguments such as `stick[damage=1]` or `@e[type=pig]`, use `parseStructuredArgument` and `renderStructuredArgument`. `mapEmbeddedData` transforms the data inside a single argument.

The third parameter of `update` is the command that `execute ... run` executes, if there is one.

Chat messages, for example after `say`, are never interpreted.

## Item components

`updateItemComponent` finds a component everywhere: in recipes, loot tables and other JSON files, in arguments such as `stick[food={...}]`, and in item data such as `{id:"stick",components:{...}}`.

```ts
updateItemComponent({
  title: 'Convert `custom_model_data` to lists',
  component: 'custom_model_data',
  update: (components, report) => {
    const value = components.get('custom_model_data');
    if (value !== undefined && !isObject(value)) {
      components.set('custom_model_data', { floats: [value] });
    }
  },
});
```

`components` has the methods `has`, `get`, `set`, `delete`, `rename` and `markRemoved`. The callback also runs for removed components (`!food`), so check with `has` first. Mentions that cannot be understood, such as data paths, are reported automatically.

## Identifiers

The same word can mean different things, so state where these identifiers occur:

```ts
renameIdentifiers({
  registry: 'attribute',
  ids: { 'generic.max_health': 'max_health' },
  properties: ['attribute', 'type', 'id'], // in JSON and command data
  commandArguments: { attribute: 1 }, // attribute <target> <attribute>
});
```

Other mentions in commands are reported as warnings. Identifiers keep their style with or without `minecraft:`.

## Report what cannot be migrated

Every callback receives a reporter that knows the file and line:

| Method | Use it when | Effect |
| --- | --- | --- |
| `report.info` | something is worth knowing | none |
| `report.repaired` | a mistake that the datapack already contained was corrected | the user is told that there were repairs |
| `report.warning` | something may behave differently | the user is asked to review it |
| `report.unsupported` | something was left unmigrated | the user is told that manual work is required |
| `report.error` | continuing would cause damage | the migration fails without output |

```ts
reportCommands({
  pattern: /\bShotFromCrossbow\b/,
  message: 'The field `ShotFromCrossbow` was removed. Use `weapon` instead.',
});

reportObjects({
  in: 'worldgen/placed_feature',
  where: (object) => object.type === 'minecraft:carving_mask',
  message: 'The placement modifier `carving_mask` was removed.',
});

reportRemovedFeatureFlag('update_1_21');
```

Say what the user can do, not only what is wrong.

## Custom operations

Use a custom operation for transformations across several files. To find commands in it, apply `updateCommands` to the context. `mapFunctionCommands` changes the lines of one function, and `parseCommandLine` splits them:

```ts
customOperation('Create a tag for all example items', (context) => {
  const items = context.resources('recipe').map((file) => file.id);
  context.writeJson('data/example/tags/item/crafted.json', { values: items });
});
```

Sometimes the new value of a property depends on something that only the running game knows. In this case, `redirectEntityWrites` makes all commands that change the property of existing entities write to a storage, and then calls a function that calculates the new data for `@s`:

```ts
customOperation('Calculate when the anger of existing mobs ends', (context) => {
  const isUsed = redirectEntityWrites(context, {
    property: 'AngerTime',
    storage: 'datapack_patcher:anger',
    handler: 'datapack_patcher:anger/start',
  });
  if (isUsed) context.writeText('data/datapack_patcher/function/anger/start.mcfunction', START);
});
```

The context offers `sourceFormat`, `resources`, `exists`, `readText`, `writeText`, `readJson`, `writeJson`, `move`, `delete` and `reportAt`. Results are always sorted, so patches are deterministic. Do not use random values, the current time or network access.

## Values

JSON and SNBT are represented as ordinary JavaScript values. Two things are different:

- Typed values such as `1b`, `2.5f`, `[I;1,2]` and macro placeholders such as `$(name)` are kept as `Literal` objects, so nothing gets lost. Use `asNumber` and `asIntegerList` to read them.
- Properties can have any type. Check with `isObject`, `Array.isArray` or `typeof` before you use them. Datapacks contain mistakes.

Other helpers are `renameKey`, `replaceProperties`, `orderProperties` (for text that the game compares), `visitObjects`, `isSameId`, `withNamespace`, `withoutDefaultNamespace` and `createIdMapper`.
