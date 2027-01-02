# Three numbers, one after the other.
function datapack_patcher:projectiles/main_1

say between
execute as @e[type=fireball] at @s run function datapack_patcher:projectiles/main_2
function datapack_patcher:projectiles/main_3

# The whole vector.
function datapack_patcher:projectiles/main_4
execute as @e[type=dragon_fireball] run function datapack_patcher:projectiles/main_5
function datapack_patcher:projectiles/main_6
execute as @e[type=fireball] run data merge entity @s {Motion:[0.0,-6.0,0.0],acceleration_power:1d}
