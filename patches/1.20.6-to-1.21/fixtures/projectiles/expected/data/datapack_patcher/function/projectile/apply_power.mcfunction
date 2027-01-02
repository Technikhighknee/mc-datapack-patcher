# Gives the projectile `@s` the acceleration in the storage `datapack_patcher:projectile`.
execute unless data storage datapack_patcher:projectile power[2] run return fail
scoreboard objectives add datapack_patcher.math dummy
data modify storage datapack_patcher:projectile vector set from entity @s Motion
execute store result score #speed datapack_patcher.math run function datapack_patcher:projectile/measure
data modify storage datapack_patcher:projectile vector set from storage datapack_patcher:projectile power
execute store result score #power datapack_patcher.math run function datapack_patcher:projectile/measure
execute store result entity @s acceleration_power double 0.0001 run scoreboard players get #power datapack_patcher.math
execute if score #power datapack_patcher.math matches 0 run return 1
# A projectile that does not move needs a direction, but hardly any speed.
execute if score #speed datapack_patcher.math matches ..9 run scoreboard players set #speed datapack_patcher.math 10
execute if score #speed datapack_patcher.math matches 200000.. run scoreboard players set #speed datapack_patcher.math 200000
scoreboard players set #factor datapack_patcher.math 10000
scoreboard players operation #speed datapack_patcher.math *= #factor datapack_patcher.math
scoreboard players operation #speed datapack_patcher.math /= #power datapack_patcher.math
execute store result storage datapack_patcher:projectile ratio.value double 0.00000001 run scoreboard players get #speed datapack_patcher.math
function datapack_patcher:projectile/set_motion with storage datapack_patcher:projectile ratio
