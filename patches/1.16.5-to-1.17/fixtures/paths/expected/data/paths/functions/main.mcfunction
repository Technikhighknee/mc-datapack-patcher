setblock ~ ~ ~ minecraft:dirt_path
fill ~ ~ ~ ~1 ~ ~1 dirt_path replace dirt
fill ~ ~ ~ ~1 ~ ~1 dirt replace dirt_path
execute if block ~ ~-1 ~ minecraft:dirt_path run say grass_path below
clone ~ ~ ~ ~1 ~ ~1 ~ ~5 ~ filtered dirt_path
give @p dirt_path{CanPlaceOn:["minecraft:dirt_path"]} 3
clear @a minecraft:dirt_path
item replace entity @p hotbar.0 with dirt_path 2
item replace block ~ ~ ~ container.4 with minecraft:dirt_path
summon falling_block ~ ~2 ~ {BlockState:{Name:"minecraft:dirt_path"},Time:1}
summon item ~ ~ ~ {Item:{id:"minecraft:dirt_path",Count:1b}}
particle block dirt_path ~ ~ ~ 0 0 0 1 10
particle minecraft:item dirt_path ~ ~ ~ 0 0 0 1 10
scoreboard objectives add mined minecraft.mined:minecraft.dirt_path
scoreboard objectives add grass_path dummy
scoreboard players set #grass_path grass_path 1
tag @s add grass_path
tellraw @a {"translate":"block.minecraft.dirt_path"}
loot spawn ~ ~ ~ loot minecraft:blocks/dirt_path
