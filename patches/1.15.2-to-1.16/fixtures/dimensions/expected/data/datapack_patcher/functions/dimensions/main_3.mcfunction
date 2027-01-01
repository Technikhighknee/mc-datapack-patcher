data modify storage datapack_patcher:dimension value set value 0
execute as @s if entity @s[predicate=datapack_patcher:in_dimension_7160febe] run data modify storage datapack_patcher:dimension value set value -1
execute as @s if entity @s[predicate=datapack_patcher:in_dimension_0abeab5b] run data modify storage datapack_patcher:dimension value set value 1
data modify storage dimensions:main last set from storage datapack_patcher:dimension value
