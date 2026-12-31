locate village_plains
locate #minecraft:village
execute as @a at @s run locatebiome minecraft:plains
execute store result score @s distance run locate end_city
placefeature minecraft:oak ~ ~ ~
placefeature commands:rock
particle vibration 0 64 0 5 64 5 20 0 64 0 0 0 0 0 1 force
particle minecraft:flame ~ ~ ~ 0 0 0 0 1
say locate village, then locatebiome plains
tag @s add locate
