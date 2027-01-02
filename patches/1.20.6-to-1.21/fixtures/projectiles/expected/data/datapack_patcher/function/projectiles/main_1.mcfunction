data modify storage datapack_patcher:projectile power set value [0.0d,0.0d,0.0d]
execute store result storage datapack_patcher:projectile power[0] double 0.001 run scoreboard players get @s x
execute store result storage datapack_patcher:projectile power[1] double 0.001 run scoreboard players get @s y
execute store result storage datapack_patcher:projectile power[2] double 0.001 run scoreboard players operation #z2 a -= #z1 a
function datapack_patcher:projectile/apply_power
