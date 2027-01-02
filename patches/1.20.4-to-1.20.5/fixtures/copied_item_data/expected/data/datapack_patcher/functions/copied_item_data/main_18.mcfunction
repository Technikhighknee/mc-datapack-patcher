execute unless data entity @e[tag=datapack_patcher.target,limit=1] item.id run return fail
summon item ~ ~ ~ {Tags:["datapack_patcher.drop"],PickupDelay:10s,Motion:[0.0d,0.2d,0.0d],Item:{id:"minecraft:stone",count:1}}
data modify entity @e[tag=datapack_patcher.drop,limit=1] Item set from entity @e[tag=datapack_patcher.target,limit=1] item
tag @e[tag=datapack_patcher.drop,limit=1] remove datapack_patcher.drop
