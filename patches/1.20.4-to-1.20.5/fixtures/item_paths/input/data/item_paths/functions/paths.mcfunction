execute if data entity @s SelectedItem.tag.wand{id:"fire"} run say a
data remove entity @s SelectedItem.tag.list[{a:1b}]
data get entity @s SelectedItem.tag.AttributeModifiers[{AttributeName:"generic.luck"}].Amount
execute if data entity @s SelectedItem.tag.Enchantments[{id:"minecraft:mending",lvl:1s}] run say a
data get entity 00030f98-0003-0f98-0003-0f9800030f98 HandItems[0].tag.SkullOwner.Name
data modify entity @s HandItems[0].tag.Enchantments set value [{}]
data modify entity @s HandItems[0].tag.Enchantments set value []
data get entity @s Inventory[{id:"minecraft:filled_map"}].tag.map
data get entity @s Inventory[{id:"minecraft:stick"}].tag.map
data get entity @s SelectedItem.tag.LodestonePos.X
$data get entity @s $(path).tag.CustomModelData
$data get entity @s $(path).Count
data get storage item_paths:main wand.tag.Enchantments[{id:"minecraft:loyalty"}].lvl
data modify storage item_paths:main held set from entity @s SelectedItem
data get storage item_paths:main held.tag.display.Name
data modify entity @s Item.tag.AttributeModifiers append value {AttributeName:"generic.luck",Name:"a",Amount:1,Operation:0,UUID:[I;1,2,3,4]}
loot spawn ~ ~ ~ mine ~ 0 ~ air{drop_contents:1b}
data merge entity @s {Item:{id:"minecraft:air"}}
