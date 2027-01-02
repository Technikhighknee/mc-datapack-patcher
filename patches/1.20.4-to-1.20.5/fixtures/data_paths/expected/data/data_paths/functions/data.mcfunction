data get entity @s Health
data get storage data_paths:main players[0].name
data modify storage data_paths:main Leash set value {X:1}
data get entity @s SelectedItem.components."minecraft:custom_data".wand
execute store result score @s mana run data get entity @s SelectedItem.components."minecraft:custom_data".wand.mana 1
execute if data entity @s SelectedItem.components."minecraft:custom_data".wand run say wand
execute unless data entity @s Inventory[{Slot:-106b}].components."minecraft:custom_data".shielded run say none
execute if data entity @s Inventory[{id:"minecraft:turtle_scute",count:2,components:{"minecraft:custom_data":{a:1b}}}] run say two
execute store result score @s count run data get entity @s SelectedItem.count
data get entity @s HandItems[0].components."minecraft:damage"
data get entity @s SelectedItem.components."minecraft:custom_name"
data get entity @s SelectedItem.components."minecraft:enchantments".levels."minecraft:sharpness"
data get block ~ ~ ~ Items[0].components."minecraft:custom_data".key
data modify entity @e[type=item,limit=1] Item.components."minecraft:custom_data".owner set from entity @s UUID
data modify entity @e[type=item,limit=1] Item.components."minecraft:custom_model_data" set value 5
data modify entity @e[type=item,limit=1] Item.components."minecraft:lore" append value '{"text":"New line"}'
data modify entity @e[type=item,limit=1] Item.components."minecraft:enchantments".levels merge value {"minecraft:sharpness":3}
data modify entity @e[type=item,limit=1] Item.components merge value {"minecraft:damage":3,"minecraft:custom_data":{a:1b}}
data remove entity @e[type=item,limit=1] Item.components."minecraft:custom_data".owner
data remove block ~ ~ ~ Items[{Slot:0b}].components."minecraft:custom_name"
execute store result entity @e[type=item,limit=1] Item.components."minecraft:custom_data".level int 1 run scoreboard players get @s level
execute store result entity @e[type=item,limit=1] Item.count byte 1 run scoreboard players get @s level
data modify entity @e[type=horse,limit=1] body_armor_item set value {id:"minecraft:iron_horse_armor",count:1}
data get entity @e[type=bee,limit=1] hive_pos[0]
data modify storage data_paths:main Items append value {Slot:0b,id:"minecraft:stick",count:1,components:{"minecraft:custom_data":{wand:1b}}}
data modify storage data_paths:main Items[0].components."minecraft:custom_data".wand set value 2b
data modify storage data_paths:main item set from entity @s SelectedItem
data modify storage data_paths:main wand set from entity @s SelectedItem.components."minecraft:custom_data".wand
function data_paths:macro with entity @s SelectedItem.components."minecraft:custom_data"
function data_paths:macro {item:{id:"minecraft:stick",count:1,components:{"minecraft:custom_data":{a:1b}}}}
# The chest of a mule starts at slot 0.
execute if data entity @e[type=mule,limit=1] Items[{Slot:3b}] run data remove entity @e[type=mule,limit=1] Items[{Slot:0b}]
# Enchantments lost their order, so the commands look for the one that exists.
execute store result score @s data_paths run function datapack_patcher:data_paths/data_1
function datapack_patcher:data_paths/data_2
execute store success score @s data_paths run function datapack_patcher:data_paths/data_3
data remove block 0 0 0 Items[{components:{"minecraft:enchantments":{levels:{"minecraft:vanishing_curse":1}}}}]
function datapack_patcher:data_paths/data_6
function datapack_patcher:data_paths/data_7
execute as @e[type=donkey] run data modify entity @s Items[2].components."minecraft:enchantment_glint_override" set value true
