data modify block ~ ~ ~ SpawnData.entity.id set value "minecraft:pig"
data get block ~ ~ ~ Delay
data modify block ~ ~ ~ SpawnData.entity set from storage nbt_paths:main entity
data modify block ~ ~ ~ SpawnData set value {entity:{id:"minecraft:pig"}}
data modify block ~ ~ ~ SpawnPotentials append value {weight:2,data:{entity:{id:"minecraft:pig"}}}
data get block ~ ~ ~ SpawnPotentials[0].data.entity.id
execute if data block ~ ~ ~ SpawnData.entity{id:"minecraft:pig"} run data remove block ~ ~ ~ SpawnData
