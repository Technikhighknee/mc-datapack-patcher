locate structure village_plains
locate structure #minecraft:village
execute as @a at @s run locate biome minecraft:plains
execute store result score @s distance run locate structure end_city
place feature minecraft:oak ~ ~ ~
place feature commands:rock
particle vibration 5 64 5 20 0 64 0 0 0 0 0 1 force
particle minecraft:flame ~ ~ ~ 0 0 0 0 1
say locate village, then locatebiome plains
tag @s add locate
