summon minecraft:spruce_boat ~ ~ ~ {CustomName:'"Ship"'}
summon minecraft:bamboo_chest_raft ~ ~ ~ {}
summon minecraft:oak_boat
summon pig ~ ~ ~ {Passengers:[{id:"minecraft:cherry_boat"}]}
kill @e[type=#minecraft:boat,distance=..5]
execute as @e[type=!#minecraft:boat] run say Not a boat
execute if entity @s[type=minecraft:oak_boat,tag=old] run say Oak
execute if entity @s[type=#minecraft:boat,type=!minecraft:oak_boat] run say Not oak
kill @e[type=#datapack_patcher:chest_boat]
