data remove storage datapack_patcher:item item
data modify storage datapack_patcher:item item set from entity @s item
data modify storage datapack_patcher:item item.components."minecraft:custom_model_data" set from storage datapack_patcher:item copies.CustomModelData
data modify entity @s item set from storage datapack_patcher:item item
