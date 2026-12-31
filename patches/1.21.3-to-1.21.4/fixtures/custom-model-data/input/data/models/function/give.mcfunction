give @s stick[custom_model_data=5,custom_name='"Wand"'] 1
give @s stick[minecraft:custom_model_data=7]
$give @s stick[custom_model_data=$(model)]
summon item ~ ~ ~ {Item:{id:"minecraft:stick",count:1,components:{"minecraft:custom_model_data":12}}}
execute if items entity @s weapon *[custom_model_data=5] run say Wand
give @s leather_helmet[equippable={slot:"head",model:"example:crown"}]
