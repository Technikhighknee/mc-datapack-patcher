# `food` became several components.
data remove entity @s SelectedItem.components."minecraft:food"
data modify block 0 0 0 Items[0].components.'minecraft:food' set value {nutrition:2,saturation:1f,eat_seconds:2f}
execute if data entity @s SelectedItem.components.food run say food
data modify storage component_paths:main item.components."minecraft:food".eat_seconds set value 3f
# Only items have components with a namespace, so nothing else has to tell what the storage contains.
data modify storage component_paths:main item.components."minecraft:fire_resistant" set value {}
data modify storage component_paths:main item.components set value {"minecraft:fire_resistant":{}}
execute if data storage component_paths:main item.components{"minecraft:fire_resistant":{}} run say fireproof
# This is data of the author.
data modify storage component_paths:main car.components.food set value {nutrition:2}
