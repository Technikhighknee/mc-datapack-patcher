locate #village
execute as @a at @s run locate end_city
execute store result score #village distance run locate #mineshaft
locatebiome minecraft:plains
say locate village
tag @s add village
