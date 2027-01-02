data remove storage datapack_patcher:item copies
data modify storage datapack_patcher:item copies.CustomModelData set from entity @s SelectedItem.components."minecraft:custom_model_data"
tag @s add datapack_patcher.target
loot replace entity @s weapon.offhand loot copied_item_data:stick
execute as @e[tag=datapack_patcher.target] run function datapack_patcher:copied_item_data/main_13
tag @e[tag=datapack_patcher.target] remove datapack_patcher.target
