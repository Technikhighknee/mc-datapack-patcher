give @s stick[custom_model_data={floats:[5]},custom_name='"Wand"'] 1
give @s stick[minecraft:custom_model_data={floats:[7]}]
$give @s stick[custom_model_data={floats:[$(model)]}]
summon item ~ ~ ~ {Item:{id:"minecraft:stick",count:1,components:{"minecraft:custom_model_data":{floats:[12]}}}}
execute if items entity @s weapon *[custom_model_data={floats:[5]}] run say Wand
give @s leather_helmet[equippable={slot:"head",asset_id:"example:crown"}]
