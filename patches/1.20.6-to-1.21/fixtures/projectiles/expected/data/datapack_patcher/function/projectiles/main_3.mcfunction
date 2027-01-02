data modify storage datapack_patcher:projectile power set value [0.0d,0.0d,0.0d]
data modify storage datapack_patcher:projectile power[0] set value 0.1d
data modify storage datapack_patcher:projectile power[1] set from storage a:b y
data modify storage datapack_patcher:projectile power[2] set value 0.0d
execute as @e[type=small_fireball,limit=1] run function datapack_patcher:projectile/apply_power
