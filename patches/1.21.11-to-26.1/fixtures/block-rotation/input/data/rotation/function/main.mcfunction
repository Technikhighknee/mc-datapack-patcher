setblock ~ ~ ~ oak_sign
setblock ~ ~ ~ minecraft:red_banner{patterns:[]} replace
setblock ~ ~ ~ pale_oak_hanging_sign[waterlogged=true]
setblock ~ ~ ~ oak_sign[rotation=4]
setblock ~ ~ ~ oak_wall_sign[facing=north]
setblock ~ ~ ~ red_wall_banner
fill ~ ~ ~ ~1 ~ ~ white_banner replace oak_sign
execute if block ~ ~ ~ oak_sign run say oak_sign
give @s oak_sign
summon block_display ~ ~ ~ {block_state:{Name:"minecraft:oak_sign"}}
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:stone"}}
data modify storage rotation:a value set value {Name:"minecraft:oak_sign"}
