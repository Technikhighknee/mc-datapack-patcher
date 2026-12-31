setblock ~ ~ ~ grass
fill 0 0 0 5 0 5 minecraft:grass replace minecraft:grass_block
fill 0 0 0 5 0 5 air replace grass
execute if block ~ ~ ~ minecraft:grass run give @s grass{display:{Name:'"grass"'}} 5
clear @a[tag=grass] minecraft:grass 1
particle block minecraft:grass ~ ~ ~ 0 0 0 0 10
item replace entity @s weapon.mainhand with grass
loot give @s loot minecraft:blocks/grass
summon item ~ ~ ~ {Item:{id:"minecraft:grass",Count:1b,tag:{CanPlaceOn:["grass","minecraft:grass_block"]}}}
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:grass"}}
execute if data entity @s Inventory[{id:"minecraft:grass"}] run tag @s add grass
scoreboard objectives add grass minecraft.mined:minecraft.grass
scoreboard objectives add used used:grass
tellraw @a {"text":"minecraft:grass","extra":[{"translate":"block.minecraft.grass"}]}
playsound minecraft:block.grass.break block @a
say minecraft:grass
setblock ~ ~ ~ tall_grass
setblock ~ ~ ~ grass_block
data modify entity @e[type=item,limit=1] Item.id set value "minecraft:grass"
