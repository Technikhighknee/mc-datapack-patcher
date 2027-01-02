data remove storage datapack_patcher:item copies
data modify storage datapack_patcher:item copies.LodestonePos_X set from storage copied_item_data:item X
data modify storage datapack_patcher:item copies.LodestonePos_Y set from storage copied_item_data:item Y
data modify storage datapack_patcher:item copies.LodestonePos_Z set from storage copied_item_data:item Z
data modify storage datapack_patcher:item copies.LodestoneDimension set from storage copied_item_data:item Dimension
execute positioned ~ ~1 ~ summon item_display run function datapack_patcher:copied_item_data/main_7
