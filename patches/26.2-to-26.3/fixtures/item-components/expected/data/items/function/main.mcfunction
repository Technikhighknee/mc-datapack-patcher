give @s decorated_pot[pot_decorations={left:{id:"minecraft:angler_pottery_sherd"},front:{id:"skull_pottery_sherd"}}]
give @s stick[attack_animation={type:"stab",duration:10},custom_data={swing_animation:1},interact_animation={type:"stab",duration:10}]
give @s iron_spear[!minecraft:attack_animation,!minecraft:interact_animation]
execute if items entity @s weapon.mainhand potion[potion_contents~{potions:"minecraft:healing"},!potion_contents~{potions:["strong_healing","minecraft:swiftness"]}] run say hi
execute if items entity @s weapon.mainhand potion[potion_contents={potion:"minecraft:healing"}] run say hi
setblock ~ ~ ~ decorated_pot{sherds:{back:{id:"minecraft:angler_pottery_sherd"}}}
setblock ~ ~ ~ oak_sign{front_text:{messages:[{text:"Go",click_event:{action:"run_command",command:"say hi"}},"","",""]},allow_op_features:true}
setblock ~ ~ ~ oak_sign{front_text:{messages:["click_event","","",""]}}
give @s oak_sign[block_entity_data={id:"minecraft:sign",back_text:{messages:[{selector:"@p"},"","",""]},allow_op_features:true}]
execute if data block ~ ~ ~ {cooking_time_spent:5,id:"minecraft:furnace"} run say 5s
execute if data block ~ ~ ~ {Fuel:20,BrewTime:400} run say 20b
data merge entity @s {Fuel:20s}
say pot_decorations=["brick"] swing_animation map_color
give @s stick[tooltip_display={hidden_components:["pot_decorations","minecraft:attack_animation","minecraft:interact_animation"]}]
execute store result score @s count run data get entity @s SelectedItem.components."minecraft:pot_decorations".left.id
function datapack_patcher:items/main_1
data modify block ~ ~ ~ sherds.back.id set value "angler_pottery_sherd"
data modify entity @e[type=item,limit=1] Item.components."minecraft:pot_decorations" set value {left:{id:"angler_pottery_sherd"}}
