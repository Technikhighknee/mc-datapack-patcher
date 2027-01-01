setblock 0 64 0 cobblestone_wall[north=low,south=none,up=true]
fill 0 64 0 1 64 1 minecraft:brick_wall[east=low] replace minecraft:brick_wall[west=none]
setblock 0 64 0 jigsaw[orientation=up_north]{pool:"blocks:pool",name:"blocks:door",final_state:"minecraft:air",target:"blocks:door"}
setblock 0 64 0 minecraft:jigsaw[orientation=west_up]
setblock 0 64 0 oak_fence[north=true]
setblock 0 64 0 wall_torch[facing=north]
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:granite_wall",Properties:{north:"low",up:"true",east:"none"}},Time:1}
execute if block 0 64 0 cobblestone_wall[up=true] run say wall
execute if block ~ ~ ~ cobblestone_wall[up=true] unless block ~ ~ ~ cobblestone_wall[up=true,north=none] run say connected
execute unless block ~ ~ ~ cobblestone_wall[north=low] unless block ~ ~ ~ cobblestone_wall[north=tall] if block ~ ~-1 ~ #walls unless block ~ ~-1 ~ #walls[east=none] unless block ~ ~-1 ~ #walls[west=none] run say connected
