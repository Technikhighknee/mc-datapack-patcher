# Until 1.20.4, this level of levitation held players in the air. Other entities still get the effect.
execute unless entity @s[type=minecraft:player] run return run effect give @s levitation infinite 255 true
effect give @s minecraft:unluck infinite 0 true
tag @s add datapack_patcher.levitation
attribute @s minecraft:generic.gravity modifier remove 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a03
attribute @s minecraft:generic.safe_fall_distance modifier remove 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a04
attribute @s minecraft:generic.gravity modifier add 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a03 "datapack_patcher.levitation" -1 add_multiplied_total
attribute @s minecraft:generic.safe_fall_distance modifier add 9f6a1c52-6b0e-4a43-8d53-0c2f6c1b7a04 "datapack_patcher.levitation" 1024 add_value
