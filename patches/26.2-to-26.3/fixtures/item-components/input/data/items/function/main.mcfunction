give @s decorated_pot[pot_decorations=["minecraft:brick","minecraft:angler_pottery_sherd","brick","skull_pottery_sherd"]]
give @s stick[swing_animation={type:"stab",duration:10},custom_data={swing_animation:1}]
give @s iron_spear[!minecraft:swing_animation]
execute if items entity @s weapon.mainhand potion[potion_contents~"minecraft:healing",!potion_contents~[strong_healing,"minecraft:swiftness"]] run say hi
execute if items entity @s weapon.mainhand potion[potion_contents={potion:"minecraft:healing"}] run say hi
setblock ~ ~ ~ decorated_pot{sherds:["minecraft:angler_pottery_sherd","minecraft:brick","minecraft:brick","minecraft:brick"]}
setblock ~ ~ ~ oak_sign{front_text:{messages:[{text:"Go",click_event:{action:"run_command",command:"say hi"}},"","",""]}}
setblock ~ ~ ~ oak_sign{front_text:{messages:["click_event","","",""]}}
give @s oak_sign[block_entity_data={id:"minecraft:sign",back_text:{messages:[{selector:"@p"},"","",""]}}]
execute if data block ~ ~ ~ {cooking_time_spent:5s,id:"minecraft:furnace"} run say 5s
execute if data block ~ ~ ~ {Fuel:20b,BrewTime:400s} run say 20b
data merge entity @s {Fuel:20s}
say pot_decorations=["brick"] swing_animation map_color
give @s stick[tooltip_display={hidden_components:["map_color","pot_decorations","swing_animation"]}]
execute store result score @s count run data get entity @s SelectedItem.components."minecraft:pot_decorations"[1]
data modify storage items:main pot set from block ~ ~ ~ sherds
data modify block ~ ~ ~ sherds[0] set value "angler_pottery_sherd"
data modify entity @e[type=item,limit=1] Item.components."minecraft:pot_decorations" set value ["brick","angler_pottery_sherd"]
