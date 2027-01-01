item modify entity @s weapon.mainhand {type:"minecraft:copy_name",source:"attacker",condition:{type:"minecraft:entity_properties",entity:"attacker",predicate:{}}}
execute if predicate {type:"minecraft:float_value_check",value:{type:"minecraft:enchantment_level",amount:1},test:{min:1}} run say hi
item modify entity @s weapon.mainhand bad:bonus
execute as @e[predicate=bad:level] run say hi
item modify entity @s weapon.mainhand {type:"minecraft:apply_bonus",enchantment:"minecraft:fortune",formula:"minecraft:ore_drops",condition:{type:"minecraft:match_tool",predicate:{items:"minecraft:stick"}}}
execute if predicate {type:"entity_properties",entity:"this",predicate:{location:{fluid:{fluids:["water","flowing_lava"]}}}} run say hi
