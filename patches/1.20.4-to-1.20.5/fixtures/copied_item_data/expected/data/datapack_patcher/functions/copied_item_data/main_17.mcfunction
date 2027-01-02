data remove storage datapack_patcher:item copies
data modify storage datapack_patcher:item copies.data set from entity @s SelectedItem.components
tag @s add datapack_patcher.target
loot replace entity @s weapon.mainhand loot copied_item_data:axe
execute as @e[tag=datapack_patcher.target] run function datapack_patcher:copied_item_data/main_16
tag @e[tag=datapack_patcher.target] remove datapack_patcher.target
