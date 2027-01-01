execute if entity @s[tag=datapack_patcher.jump_boost] run effect clear @s minecraft:unluck
execute if entity @s[tag=datapack_patcher.jump_boost] run return run function datapack_patcher:restore_jumping
return run effect clear @s minecraft:jump_boost
