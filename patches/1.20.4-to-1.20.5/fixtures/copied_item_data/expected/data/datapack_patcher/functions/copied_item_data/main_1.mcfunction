# Runs as an invisible entity, because commands cannot change the items of players.
item replace entity @s container.0 from entity @e[tag=datapack_patcher.holder,limit=1] weapon.mainhand
execute unless data entity @s item.id run return run kill @s
data remove storage datapack_patcher:item item
data modify storage datapack_patcher:item item set from entity @s item
data modify storage datapack_patcher:item item.components."minecraft:damage" set from storage datapack_patcher:item copies.Damage
data modify storage datapack_patcher:item item.components."minecraft:enchantments".levels set from storage datapack_patcher:item copies.Enchantments
data modify entity @s item set from storage datapack_patcher:item item
execute if data entity @s item.id run item replace entity @e[tag=datapack_patcher.holder,limit=1] weapon.mainhand from entity @s container.0
kill @s
