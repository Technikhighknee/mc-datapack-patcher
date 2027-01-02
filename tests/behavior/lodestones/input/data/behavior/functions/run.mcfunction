summon item 1 100 1 {NoGravity:1b,Item:{id:"minecraft:compass",Count:1b,tag:{LodestoneDimension:"minecraft:overworld",LodestonePos:{X:1,Y:2,Z:3},LodestoneTracked:0b}}}
execute store result storage behavior:result overworld int 1 if entity @e[type=item,nbt={Item:{tag:{LodestoneDimension:"minecraft:overworld"}}}]
execute store result storage behavior:result nether int 1 if entity @e[type=item,nbt={Item:{tag:{LodestoneDimension:"minecraft:the_nether"}}}]
execute store result storage behavior:result position int 1 if entity @e[type=item,nbt={Item:{tag:{LodestonePos:{X:1,Y:2,Z:3}}}}]
execute store result storage behavior:result height int 1 run data get entity @e[type=item,limit=1] Item.tag.LodestonePos.Y
