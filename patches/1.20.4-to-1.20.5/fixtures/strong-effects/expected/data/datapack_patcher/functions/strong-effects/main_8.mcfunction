execute unless entity @s[tag=datapack_patcher.levitation] run return run effect clear @s minecraft:levitation
function datapack_patcher:restore_levitation
execute if entity @s[tag=datapack_patcher.jump_boost] run return 1
execute if entity @s[tag=datapack_patcher.haste] run return 1
effect clear @s minecraft:unluck
