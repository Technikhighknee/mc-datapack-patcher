execute unless data entity @e[tag=datapack_patcher.target,limit=1] item.id run return fail
summon item ~ ~ ~ {Tags:["datapack_patcher.drop"],PickupDelay:0s,Item:{id:"minecraft:stone",count:1}}
data modify entity @e[tag=datapack_patcher.drop,limit=1] Item set from entity @e[tag=datapack_patcher.target,limit=1] item
data modify entity @e[tag=datapack_patcher.drop,limit=1] Owner set from entity @s UUID
tag @e[tag=datapack_patcher.drop,limit=1] remove datapack_patcher.drop
