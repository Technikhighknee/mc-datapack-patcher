loot spawn ~ ~ ~ loot elsewhere:boss
execute as @a run loot give @s loot {pools:[{rolls:1,entries:[{type:"minecraft:item",name:"minecraft:stone",modifier:{type:"minecraft:enchanted_count_increase",enchantment:"minecraft:looting",count:1,condition:{type:"minecraft:entity_properties",entity:"attacker",predicate:{}}}}]}]}
