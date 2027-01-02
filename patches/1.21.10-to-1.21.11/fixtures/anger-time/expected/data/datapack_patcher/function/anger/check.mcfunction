execute store result score #end datapack_patcher.math run data get entity @s anger_end_time
execute if score #end datapack_patcher.math > #now datapack_patcher.math run return 0
data modify entity @s anger_end_time set value -1L
tag @s remove datapack_patcher.angry
