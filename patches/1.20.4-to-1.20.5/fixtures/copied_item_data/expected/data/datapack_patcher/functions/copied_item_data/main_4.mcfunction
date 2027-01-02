# Runs as an invisible entity, because commands cannot change the items of players.
item replace entity @s container.0 from entity @e[tag=datapack_patcher.holder,limit=1] hotbar.0
execute unless data entity @s item.id run return run kill @s
data remove storage datapack_patcher:item item
data modify storage datapack_patcher:item item set from entity @s item
execute unless data storage datapack_patcher:item item.components."minecraft:lodestone_tracker".target.pos run data modify storage datapack_patcher:item item.components."minecraft:lodestone_tracker".target.pos set value [I;0,0,0]
data modify storage datapack_patcher:item item.components."minecraft:lodestone_tracker".target.pos[0] set from storage datapack_patcher:item copies.LodestonePos_X
data modify storage datapack_patcher:item item.components."minecraft:lodestone_tracker".target.pos[1] set from storage datapack_patcher:item copies.LodestonePos_Y
data modify storage datapack_patcher:item item.components."minecraft:lodestone_tracker".target.pos[2] set from storage datapack_patcher:item copies.LodestonePos_Z
data modify storage datapack_patcher:item item.components."minecraft:lodestone_tracker".target.dimension set from storage datapack_patcher:item copies.LodestoneDimension
data modify entity @s item set from storage datapack_patcher:item item
execute if data entity @s item.id run item replace entity @e[tag=datapack_patcher.holder,limit=1] hotbar.0 from entity @s container.0
kill @s
