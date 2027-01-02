# Three numbers, one after the other.
execute store result entity @s power[0] double 0.001 run scoreboard players get @s x
execute store result entity @s power[1] double 0.001 run scoreboard players get @s y

execute store result entity @s power[2] double 0.001 run scoreboard players operation #z2 a -= #z1 a
say between
execute as @e[type=fireball] at @s store result entity @s power[0] double 0.5 run data get entity @s Motion[0] 1000
execute as @e[type=fireball] at @s store result entity @s power[1] double 0.5 run data get entity @s Motion[1] 1000
execute as @e[type=fireball] at @s store result entity @s power[2] double 0.5 run data get entity @s Motion[2] 1000
data modify entity @e[type=small_fireball,limit=1] power[0] set value 0.1d
data modify entity @e[type=small_fireball,limit=1] power[1] set from storage a:b y
data modify entity @e[type=small_fireball,limit=1] power[2] set value 0.0d

# The whole vector.
data modify entity @s power set from entity @e[type=marker,limit=1] Pos
execute as @e[type=dragon_fireball] run data merge entity @s {power:[0.0,-0.1,0.0],Tags:["down"]}
data merge entity @e[type=dragon_fireball,limit=1] {power:[0.1,0.0,0.0]}
execute as @e[type=fireball] run data merge entity @s {Motion:[0.0,-6.0,0.0],power:[0.0,-1.0,0.0]}
