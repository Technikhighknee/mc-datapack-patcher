execute if data entity @s SelectedItem.components."minecraft:custom_data".wand{id:"fire"} run say a
data remove entity @s SelectedItem.components."minecraft:custom_data".list[{a:1b}]
data get entity @s SelectedItem.components."minecraft:attribute_modifiers".modifiers[{type:"minecraft:generic.luck"}].amount
execute if data entity @s SelectedItem.components."minecraft:enchantments".levels{"minecraft:mending":1} run say a
data get entity 00030f98-0003-0f98-0003-0f9800030f98 HandItems[0].components."minecraft:profile".name
data modify entity @s HandItems[0].components."minecraft:enchantment_glint_override" set value true
data modify entity @s HandItems[0].components."minecraft:enchantments".levels set value {}
data get entity @s Inventory[{id:"minecraft:filled_map"}].components."minecraft:map_id"
data get entity @s Inventory[{id:"minecraft:stick"}].components."minecraft:custom_data".map
data get entity @s SelectedItem.components."minecraft:lodestone_tracker".target.pos[0]
$data get entity @s $(path).components."minecraft:custom_model_data"
$data get entity @s $(path).count
data get storage item_paths:main wand.components."minecraft:enchantments".levels."minecraft:loyalty"
data modify storage item_paths:main held set from entity @s SelectedItem
data get storage item_paths:main held.components."minecraft:custom_name"
data modify entity @s Item.components."minecraft:attribute_modifiers".modifiers append value {type:"minecraft:generic.luck",uuid:[I;1,2,3,4],name:"a",amount:1,operation:"add_value"}
loot spawn ~ ~ ~ mine ~ 0 ~ air[custom_data={drop_contents:1b}]
data merge entity @s {Item:{id:"minecraft:air"}}
