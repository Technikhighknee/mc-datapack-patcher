data remove storage datapack_patcher:item copies
data modify storage datapack_patcher:item copies.Damage set from storage copied_item_data:item Damage
data modify storage datapack_patcher:item copies.Enchantments set from storage copied_item_data:item Enchantments
tag @s add datapack_patcher.target
item modify entity @s weapon.mainhand copied_item_data:restore
execute as @e[tag=datapack_patcher.target] run function datapack_patcher:copied_item_data/main_2
tag @e[tag=datapack_patcher.target] remove datapack_patcher.target
