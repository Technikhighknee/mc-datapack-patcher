$attribute @s generic.max_health modifier add $(uuid) bonus 2 add_value
data get entity @s Attributes[0].Modifiers[0].Name
data modify entity @s power[0] set value 0.5d
data get entity @s ShotFromCrossbow
clear @s #minecraft:music_discs
