data modify storage datapack_patcher:dimension value set value 0
execute at @s if block ~ ~-1 ~ stone as @s if entity @s[predicate=datapack_patcher:in_dimension_7160febe] run data modify storage datapack_patcher:dimension value set value -1
execute at @s if block ~ ~-1 ~ stone as @s if entity @s[predicate=datapack_patcher:in_dimension_0abeab5b] run data modify storage datapack_patcher:dimension value set value 1
execute store success score @s Dimension store result score @s Dimension at @s if block ~ ~-1 ~ stone run data get storage datapack_patcher:dimension value 10
