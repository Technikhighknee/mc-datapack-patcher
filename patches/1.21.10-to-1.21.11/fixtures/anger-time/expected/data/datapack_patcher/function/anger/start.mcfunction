# Makes the mob `@s` angry for the number of ticks in the storage `datapack_patcher:anger`.
execute unless data storage datapack_patcher:anger AngerTime run return fail
scoreboard objectives add datapack_patcher.math dummy
execute store result score #end datapack_patcher.math run data get storage datapack_patcher:anger AngerTime
execute if score #end datapack_patcher.math matches ..0 run return run data modify entity @s anger_end_time set value -1L
execute store result score #now datapack_patcher.math run time query gametime
scoreboard players operation #end datapack_patcher.math += #now datapack_patcher.math
execute store result entity @s anger_end_time long 1 run scoreboard players get #end datapack_patcher.math
tag @s add datapack_patcher.angry
