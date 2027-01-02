# The square root with the method of Newton, which starts with the largest number.
scoreboard players operation #x datapack_patcher.math *= #x datapack_patcher.math
scoreboard players operation #y datapack_patcher.math *= #y datapack_patcher.math
scoreboard players operation #z datapack_patcher.math *= #z datapack_patcher.math
scoreboard players operation #x datapack_patcher.math += #y datapack_patcher.math
scoreboard players operation #x datapack_patcher.math += #z datapack_patcher.math
execute if score #x datapack_patcher.math matches 0 run return 0
scoreboard players set #factor datapack_patcher.math 2
scoreboard players operation #y datapack_patcher.math = #x datapack_patcher.math
scoreboard players operation #y datapack_patcher.math /= #length datapack_patcher.math
scoreboard players operation #length datapack_patcher.math += #y datapack_patcher.math
scoreboard players operation #length datapack_patcher.math /= #factor datapack_patcher.math
scoreboard players operation #y datapack_patcher.math = #x datapack_patcher.math
scoreboard players operation #y datapack_patcher.math /= #length datapack_patcher.math
scoreboard players operation #length datapack_patcher.math += #y datapack_patcher.math
scoreboard players operation #length datapack_patcher.math /= #factor datapack_patcher.math
scoreboard players operation #y datapack_patcher.math = #x datapack_patcher.math
scoreboard players operation #y datapack_patcher.math /= #length datapack_patcher.math
scoreboard players operation #length datapack_patcher.math += #y datapack_patcher.math
scoreboard players operation #length datapack_patcher.math /= #factor datapack_patcher.math
scoreboard players operation #y datapack_patcher.math = #x datapack_patcher.math
scoreboard players operation #y datapack_patcher.math /= #length datapack_patcher.math
scoreboard players operation #length datapack_patcher.math += #y datapack_patcher.math
scoreboard players operation #length datapack_patcher.math /= #factor datapack_patcher.math
return run scoreboard players get #length datapack_patcher.math
