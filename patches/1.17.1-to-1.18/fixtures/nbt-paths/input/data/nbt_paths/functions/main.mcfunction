data modify block ~ ~ ~ SpawnData.id set value "minecraft:pig"
data get block ~ ~ ~ Delay
data modify block ~ ~ ~ SpawnData set from storage nbt_paths:main entity
data modify block ~ ~ ~ SpawnData set value {id:"minecraft:pig"}
data modify block ~ ~ ~ SpawnPotentials append value {Weight:2,Entity:{id:"minecraft:pig"}}
data get block ~ ~ ~ SpawnPotentials[0].Entity.id
execute if data block ~ ~ ~ SpawnData{id:"minecraft:pig"} run data remove block ~ ~ ~ SpawnData
