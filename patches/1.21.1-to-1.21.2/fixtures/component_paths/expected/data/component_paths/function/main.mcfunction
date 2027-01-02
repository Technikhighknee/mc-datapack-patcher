# `food` became several components.
function datapack_patcher:component_paths/main_1
function datapack_patcher:component_paths/main_2
execute if data entity @s SelectedItem.components."minecraft:food" run say food
data modify storage component_paths:main item.components."minecraft:consumable".consume_seconds set value 3f
# Only items have components with a namespace, so nothing else has to tell what the storage contains.
data modify storage component_paths:main item.components."minecraft:damage_resistant" set value {"types":"#minecraft:is_fire"}
data modify storage component_paths:main item.components set value {"minecraft:damage_resistant":{"types":"#minecraft:is_fire"}}
execute if data storage component_paths:main item.components{"minecraft:damage_resistant":{"types":"#minecraft:is_fire"}} run say fireproof
# This is data of the author.
data modify storage component_paths:main car.components.food set value {nutrition:2}
