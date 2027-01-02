# Until 1.20.4, this level of haste slowed down how players dig. Other entities still get the effect.
execute unless entity @s[type=minecraft:player] run return run effect give @s haste 10 253
effect give @s minecraft:unluck 10 0
tag @s add datapack_patcher.haste
attribute @s minecraft:player.block_break_speed modifier remove 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a05
attribute @s minecraft:generic.attack_speed modifier remove 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a06
attribute @s minecraft:player.block_break_speed modifier add 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a05 "datapack_patcher.haste" -0.4 add_multiplied_total
attribute @s minecraft:generic.attack_speed modifier add 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a06 "datapack_patcher.haste" 25.4 add_multiplied_total
