# Returns the length of `vector` multiplied by 10000. Scores can only store numbers up to 2147483647.
execute store result score #x datapack_patcher.math run data get storage datapack_patcher:projectile vector[0] 10000
execute store result score #y datapack_patcher.math run data get storage datapack_patcher:projectile vector[1] 10000
execute store result score #z datapack_patcher.math run data get storage datapack_patcher:projectile vector[2] 10000
scoreboard players operation #min datapack_patcher.math = #x datapack_patcher.math
scoreboard players operation #min datapack_patcher.math < #y datapack_patcher.math
scoreboard players operation #min datapack_patcher.math < #z datapack_patcher.math
scoreboard players set #factor datapack_patcher.math -1
scoreboard players operation #min datapack_patcher.math *= #factor datapack_patcher.math
scoreboard players operation #length datapack_patcher.math = #x datapack_patcher.math
scoreboard players operation #length datapack_patcher.math > #y datapack_patcher.math
scoreboard players operation #length datapack_patcher.math > #z datapack_patcher.math
scoreboard players operation #length datapack_patcher.math > #min datapack_patcher.math
execute if score #length datapack_patcher.math matches ..26000 run return run function datapack_patcher:projectile/calculate_length
execute store result score #x datapack_patcher.math run data get storage datapack_patcher:projectile vector[0] 100
execute store result score #y datapack_patcher.math run data get storage datapack_patcher:projectile vector[1] 100
execute store result score #z datapack_patcher.math run data get storage datapack_patcher:projectile vector[2] 100
scoreboard players operation #min datapack_patcher.math = #x datapack_patcher.math
scoreboard players operation #min datapack_patcher.math < #y datapack_patcher.math
scoreboard players operation #min datapack_patcher.math < #z datapack_patcher.math
scoreboard players set #factor datapack_patcher.math -1
scoreboard players operation #min datapack_patcher.math *= #factor datapack_patcher.math
scoreboard players operation #length datapack_patcher.math = #x datapack_patcher.math
scoreboard players operation #length datapack_patcher.math > #y datapack_patcher.math
scoreboard players operation #length datapack_patcher.math > #z datapack_patcher.math
scoreboard players operation #length datapack_patcher.math > #min datapack_patcher.math
execute store result score #length datapack_patcher.math run function datapack_patcher:projectile/calculate_length
scoreboard players set #factor datapack_patcher.math 100
return run scoreboard players operation #length datapack_patcher.math *= #factor datapack_patcher.math
