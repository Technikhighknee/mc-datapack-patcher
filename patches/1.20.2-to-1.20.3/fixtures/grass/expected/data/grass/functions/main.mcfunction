setblock ~ ~ ~ short_grass
fill 0 0 0 5 0 5 minecraft:short_grass replace minecraft:grass_block
fill 0 0 0 5 0 5 air replace short_grass
execute if block ~ ~ ~ minecraft:short_grass run give @s short_grass{display:{Name:'"grass"'}} 5
clear @a[tag=grass] minecraft:short_grass 1
particle block minecraft:short_grass ~ ~ ~ 0 0 0 0 10
item replace entity @s weapon.mainhand with short_grass
loot give @s loot minecraft:blocks/short_grass
summon item ~ ~ ~ {Item:{id:"minecraft:short_grass",Count:1b,tag:{CanPlaceOn:["short_grass","minecraft:grass_block"]}}}
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:short_grass"}}
execute if data entity @s Inventory[{id:"minecraft:short_grass"}] run tag @s add grass
scoreboard objectives add grass minecraft.mined:minecraft.short_grass
scoreboard objectives add used used:short_grass
tellraw @a {"text":"minecraft:grass","extra":[{"translate":"block.minecraft.short_grass"}]}
playsound minecraft:block.grass.break block @a
say minecraft:grass
setblock ~ ~ ~ tall_grass
setblock ~ ~ ~ grass_block
data modify entity @e[type=item,limit=1] Item.id set value "minecraft:short_grass"
