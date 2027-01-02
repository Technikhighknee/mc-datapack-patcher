execute unless entity @s[tag=datapack_patcher.jump_boost] run return run effect clear @s minecraft:jump_boost
function datapack_patcher:restore_jump_boost
execute if entity @s[tag=datapack_patcher.levitation] run return 1
execute if entity @s[tag=datapack_patcher.haste] run return 1
effect clear @s minecraft:unluck
