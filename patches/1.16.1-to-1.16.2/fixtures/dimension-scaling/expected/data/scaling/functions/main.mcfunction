execute in minecraft:the_nether run setblock ~ ~ ~ stone
execute as @a at @s in the_nether positioned 0 64 0 run setblock ~ ~ ~ stone
execute in minecraft:the_nether run setblock 0 64 0 stone
execute in the_nether at @s run setblock ~ ~ ~ stone
execute as @a in the_nether if entity @e[type=ghast,distance=..5] run say ghast
execute at @s run setblock ~ ~ ~ stone
execute positioned ~ ~1 ~ in overworld run teleport @s 0 64 0
tellraw @a ["walk in ~ steps"]
say execute in the_nether ~ ~ ~
