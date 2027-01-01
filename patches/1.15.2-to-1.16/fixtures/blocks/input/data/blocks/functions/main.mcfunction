setblock 0 64 0 cobblestone_wall[north=true,south=false,up=true]
fill 0 64 0 1 64 1 minecraft:brick_wall[east=true] replace minecraft:brick_wall[west=false]
setblock 0 64 0 jigsaw[facing=up]{target_pool:"blocks:pool",attachement_type:"blocks:door",final_state:"minecraft:air"}
setblock 0 64 0 minecraft:jigsaw[facing=west]
setblock 0 64 0 oak_fence[north=true]
setblock 0 64 0 wall_torch[facing=north]
summon falling_block ~ ~ ~ {BlockState:{Name:"minecraft:granite_wall",Properties:{north:"true",up:"true",east:"false"}},Time:1}
execute if block 0 64 0 cobblestone_wall[up=true] run say wall
execute if block ~ ~ ~ cobblestone_wall[north=true,up=true] run say connected
execute unless block ~ ~ ~ cobblestone_wall[north=true] if block ~ ~-1 ~ #walls[east=true,west=true] run say connected
