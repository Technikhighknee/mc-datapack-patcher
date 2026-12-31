setblock ~ ~ ~ oak_sign[rotation=8]{Text1:'{"text":"Shop"}',Text3:'"Open"',Color:"red",GlowingText:1b}
fill 0 0 0 2 0 0 minecraft:oak_wall_sign[facing=north]{Color:"blue"} replace air
setblock ~ ~1 ~ oak_sign
setblock ~ ~2 ~ chest{Items:[{Slot:0b,id:"minecraft:oak_sign",Count:1b,tag:{BlockEntityTag:{Text2:'"Hi"'}}}]}
give @s oak_sign{BlockEntityTag:{Text1:'"A"',Text2:'"B"',Text3:'"C"',Text4:'"D"'},display:{Name:'"Text1"'}}
summon falling_block ~ ~5 ~ {BlockState:{Name:"minecraft:oak_sign"},TileEntityData:{Text4:'"Down"'}}
say setblock ~ ~ ~ oak_sign{Text1:'"Hi"'}
setblock ~ ~3 ~ oak_sign{Text1:'Hello',Text2:'"b"',Text3:'',Text4:'null'}
