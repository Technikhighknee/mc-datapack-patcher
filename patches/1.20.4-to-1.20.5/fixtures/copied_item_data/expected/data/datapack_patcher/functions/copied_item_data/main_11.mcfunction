data remove storage datapack_patcher:item copies
data modify storage datapack_patcher:item copies.data set from storage copied_item_data:item tool.tag
tag @s add datapack_patcher.target
execute as @e[tag=datapack_patcher.target] run function datapack_patcher:copied_item_data/main_10
item modify entity @e[tag=datapack_patcher.target] weapon.mainhand datapack_patcher:copied_item_data/everything_step_1
tag @e[tag=datapack_patcher.target] remove datapack_patcher.target
