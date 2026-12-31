execute if predicate {type:"minecraft:match_tool",predicate:{items:"minecraft:stick"}} run say hi
execute if predicate {type:"minecraft:entity_scores",entity:"attacker",scores:{a:1}} run say hi
execute if predicate ctx:tool run item modify entity @s weapon.mainhand ctx:name
item modify entity @s weapon.mainhand {type:"minecraft:set_count",count:{type:"minecraft:score",target:"this",score:"a"}}
schedule function ctx:main 89478d
