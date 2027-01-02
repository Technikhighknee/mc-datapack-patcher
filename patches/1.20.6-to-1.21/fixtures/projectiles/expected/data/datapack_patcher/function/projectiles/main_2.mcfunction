data modify storage datapack_patcher:projectile power set value [0.0d,0.0d,0.0d]
execute store result storage datapack_patcher:projectile power[0] double 0.5 run data get entity @s Motion[0] 1000
execute store result storage datapack_patcher:projectile power[1] double 0.5 run data get entity @s Motion[1] 1000
execute store result storage datapack_patcher:projectile power[2] double 0.5 run data get entity @s Motion[2] 1000
function datapack_patcher:projectile/apply_power
