execute store result score @s yaw run data get entity @s respawn.angle
execute if data entity @s respawn.dimension run say has a spawn point
execute as @a[nbt={respawn:{angle:90f}}] run say east
data get storage rotation:main respawn.angle
tellraw @a {"nbt":"respawn.angle","entity":"@s"}
data get block ~ ~ ~ profile.properties
data get block ~ ~ ~ profile.name
gamerule spectatorsGenerateChunks false
