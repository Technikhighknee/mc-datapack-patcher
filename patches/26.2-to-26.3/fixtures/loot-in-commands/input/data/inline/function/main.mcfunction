execute if predicate {condition:"minecraft:random_chance",chance:0.5} run say hello
execute unless predicate [{condition:"minecraft:weather_check",raining:true},{condition:"minecraft:reference",name:"inline:night"}] run say {condition:"reference"}
execute if predicate {"condition":"minecraft:damage_source_properties","predicate":{"tags":[{"id":"minecraft:is_fire","expected":true}]}} run say hot
execute if predicate inline:night run item modify entity @s weapon.mainhand {function:"minecraft:set_count",count:{min:1,max:2},conditions:[{condition:"minecraft:random_chance",chance:0.1}]}
item replace entity @s armor.head with stone[custom_data={function:"minecraft:set_count",condition:"x"}] 1
item replace block ~ ~ ~ container.0 from entity @s weapon.mainhand [{function:"minecraft:set_count",count:3}]
loot give @s loot {pools:[{rolls:1.0,entries:[{type:"minecraft:tag",name:"minecraft:planks",expand:true}],conditions:[{condition:"minecraft:random_chance",chance:0.1}]}]}
loot give @s loot minecraft:chests/simple_dungeon
execute if data storage inline:data {condition:"minecraft:reference",conditions:[]} run say no
$execute if predicate {condition:"minecraft:random_chance",chance:$(chance)} run say macro
loot give @s loot {pools:[{rolls:{min:1,max:2},entries:[{type:"item",name:"stone",functions:[{function:"set_count",count:{type:"binomial",n:3,p:0.5}}]}]}]}
