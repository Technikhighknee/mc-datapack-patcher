# Until 1.20.4, this level of jump_boost weakened the jumps of players. Other entities jumped higher.
execute unless entity @s[type=minecraft:player] run return run effect give @s jump_boost 1 255 true
effect give @s minecraft:unluck 1 0 true
tag @s add datapack_patcher.jump_boost
attribute @s minecraft:generic.jump_strength modifier remove 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a01
attribute @s minecraft:generic.safe_fall_distance modifier remove 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a02
attribute @s minecraft:generic.safe_fall_distance modifier add 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a02 "datapack_patcher.jump_boost" 256 add_value
