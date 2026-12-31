setblock ~ ~ ~ oak_sign[rotation=0]
setblock ~ ~ ~ minecraft:red_banner[rotation=0]{patterns:[]} replace
setblock ~ ~ ~ pale_oak_hanging_sign[waterlogged=true,rotation=0]
setblock ~ ~ ~ oak_sign[rotation=4]
setblock ~ ~ ~ oak_wall_sign[facing=north]
setblock ~ ~ ~ red_wall_banner
fill ~ ~ ~ ~1 ~ ~ white_banner[rotation=0] replace oak_sign
execute if block ~ ~ ~ oak_sign run say oak_sign
give @s oak_sign
summon block_display ~ ~ ~ {block_state:{Name:"minecraft:oak_sign",Properties:{rotation:"0"}}}
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:stone"}}
data modify storage rotation:a value set value {Name:"minecraft:oak_sign"}
