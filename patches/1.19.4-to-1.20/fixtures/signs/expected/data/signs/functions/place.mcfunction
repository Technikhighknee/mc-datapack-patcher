setblock ~ ~ ~ oak_sign[rotation=8]{front_text:{messages:['{"text":"Shop"}','{"text":""}','"Open"','{"text":""}'],color:"red",has_glowing_text:1b}}
fill 0 0 0 2 0 0 minecraft:oak_wall_sign[facing=north]{front_text:{messages:['{"text":""}','{"text":""}','{"text":""}','{"text":""}'],color:"blue"}} replace air
setblock ~ ~1 ~ oak_sign
setblock ~ ~2 ~ chest{Items:[{Slot:0b,id:"minecraft:oak_sign",Count:1b,tag:{BlockEntityTag:{front_text:{messages:['{"text":""}','"Hi"','{"text":""}','{"text":""}']}}}}]}
give @s oak_sign{BlockEntityTag:{front_text:{messages:['"A"','"B"','"C"','"D"']}},display:{Name:'"Text1"'}}
summon falling_block ~ ~5 ~ {BlockState:{Name:"minecraft:oak_sign"},TileEntityData:{front_text:{messages:['{"text":""}','{"text":""}','{"text":""}','"Down"']}}}
say setblock ~ ~ ~ oak_sign{Text1:'"Hi"'}
setblock ~ ~3 ~ oak_sign{front_text:{messages:['{"text":""}','"b"','{"text":""}','{"text":""}']}}
