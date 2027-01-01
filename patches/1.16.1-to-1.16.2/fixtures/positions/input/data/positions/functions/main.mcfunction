execute as @a at @s in minecraft:the_nether run teleport @s ~ ~ ~
execute as @a at @s positioned ~ ~1 ~ in minecraft:the_nether if block ~ ~ ~ air run say air
execute positioned 1 64 3 in minecraft:the_nether run setblock ~ ~ ~ stone
execute as @a at @s in minecraft:the_nether run teleport @s 0 64 0
