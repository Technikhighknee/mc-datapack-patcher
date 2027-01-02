data remove storage datapack_patcher:item copies
data modify storage datapack_patcher:item copies.data set from entity @s SelectedItem.components
execute positioned ~ ~1 ~ summon item_display run tag @s add datapack_patcher.target
loot replace entity @e[tag=datapack_patcher.target,limit=1] container.0 loot copied_item_data:axe
execute as @e[tag=datapack_patcher.target,limit=1] if data entity @s item.id run function datapack_patcher:copied_item_data/main_19
execute positioned ~ ~1 ~ run function datapack_patcher:copied_item_data/main_18
kill @e[tag=datapack_patcher.target]
