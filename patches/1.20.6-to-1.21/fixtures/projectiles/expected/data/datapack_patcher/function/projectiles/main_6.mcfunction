data modify storage datapack_patcher:projectile power set value [0.1,0.0,0.0]
execute as @e[type=dragon_fireball,limit=1] run function datapack_patcher:projectile/apply_power
