say the sign says rose_red and stone_slab
tag @s add sign
scoreboard objectives add sign dummy
scoreboard players set stone_slab sign 1
setblock 0 64 0 petrified_oak_slab
execute if entity @s[tag=sign] run function identifiers:commands
give @s cobblestone_slab
