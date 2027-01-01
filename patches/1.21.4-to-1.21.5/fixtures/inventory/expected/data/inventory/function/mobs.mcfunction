function datapack_patcher:inventory/mobs_1
function datapack_patcher:inventory/mobs_2
execute as @e[type=zombie,limit=1] run function datapack_patcher:inventory/mobs_3
execute as @e[type=skeleton] run function datapack_patcher:inventory/mobs_4
data merge entity @e[type=zombie,limit=1] {drop_chances:{mainhand:0.5f,offhand:0.5f}}
data modify entity @e[type=zombie,limit=1] equipment.head set value {id:"minecraft:stone",count:1}
data remove entity @e[type=zombie,limit=1] equipment.head
summon goat ~ ~ ~ {Age:1,HasLeftHorn:false,HasRightHorn:false}
summon wind_charge ~ ~ ~ {Motion:[0.0,1.0,0.0]}
summon zombie ~ ~ ~ {attributes:[{id:"minecraft:max_health",base:40.0}],Health:20.0f}
