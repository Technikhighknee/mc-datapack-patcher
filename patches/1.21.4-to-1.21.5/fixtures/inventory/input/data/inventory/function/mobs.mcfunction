data modify storage inventory:main hands set from entity @e[type=zombie,limit=1] HandItems
data modify entity @e[type=zombie,limit=1] HandItems set from storage inventory:main hands
data merge entity @e[type=zombie,limit=1] {HandItems:[{},{}]}
execute as @e[type=skeleton] run data merge entity @s {ArmorItems:[{},{},{},{id:"minecraft:iron_helmet",count:1}]}
data modify entity @e[type=zombie,limit=1] HandDropChances set value [0.5f,0.5f]
data modify entity @e[type=zombie,limit=1] ArmorItems[3] set value {id:"minecraft:stone",count:1}
data modify entity @e[type=zombie,limit=1] ArmorItems[3] set value {}
summon goat ~ ~ ~ {Age:1}
summon wind_charge ~ ~ ~ {Motion:[0.0,1.0,0.0]}
summon zombie ~ ~ ~ {attributes:[{id:"minecraft:max_health",base:40.0}]}
