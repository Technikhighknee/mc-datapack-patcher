$attribute @s generic.max_health modifier add $(uuid) bonus 2 add_value
data get entity @s Attributes[0].Base
summon fireball ~ ~ ~ {power:[0.0,0.1,0.0]}
execute if entity @e[type=arrow,nbt={ShotFromCrossbow:1b}]
clear @s #minecraft:music_discs
