data remove storage datapack_patcher:item copies
data modify storage datapack_patcher:item copies.CustomModelData set from entity @s SelectedItem.components."minecraft:custom_model_data"
execute at @a summon item_display run tag @s add datapack_patcher.target
loot replace entity @e[tag=datapack_patcher.target,limit=1] container.0 loot copied_item_data:stick
execute as @e[tag=datapack_patcher.target,limit=1] if data entity @s item.id run function datapack_patcher:copied_item_data/main_22
execute as @a at @s run function datapack_patcher:copied_item_data/main_21
kill @e[tag=datapack_patcher.target]
