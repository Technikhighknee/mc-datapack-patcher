setblock ~ ~ ~ minecraft:grass_path
fill ~ ~ ~ ~1 ~ ~1 grass_path replace dirt
fill ~ ~ ~ ~1 ~ ~1 dirt replace grass_path
execute if block ~ ~-1 ~ minecraft:grass_path run say grass_path below
clone ~ ~ ~ ~1 ~ ~1 ~ ~5 ~ filtered grass_path
give @p grass_path{CanPlaceOn:["minecraft:grass_path"]} 3
clear @a minecraft:grass_path
replaceitem entity @p hotbar.0 grass_path 2
replaceitem block ~ ~ ~ container.4 minecraft:grass_path
summon falling_block ~ ~2 ~ {BlockState:{Name:"minecraft:grass_path"},Time:1}
summon item ~ ~ ~ {Item:{id:"minecraft:grass_path",Count:1b}}
particle block grass_path ~ ~ ~ 0 0 0 1 10
particle minecraft:item grass_path ~ ~ ~ 0 0 0 1 10
scoreboard objectives add mined minecraft.mined:minecraft.grass_path
scoreboard objectives add grass_path dummy
scoreboard players set #grass_path grass_path 1
tag @s add grass_path
tellraw @a {"translate":"block.minecraft.grass_path"}
loot spawn ~ ~ ~ loot minecraft:blocks/grass_path
