execute if predicate {type:"minecraft:random_chance",chance:0.5} run say hello
execute unless predicate {type:"minecraft:all_of",terms:[{type:"minecraft:weather_check",raining:true},"inline:night"]} run say {condition:"reference"}
execute if predicate {"type":"minecraft:damage_source_properties","predicate":{"tags":[{"id":"#minecraft:is_fire","expected":true}]}} run say hot
execute if predicate inline:night run item modify entity @s weapon.mainhand {type:"minecraft:set_count",count:{type:"minecraft:uniform",min:1,max:2},condition:{type:"minecraft:random_chance",chance:0.1}}
item replace entity @s armor.head with stone[custom_data={function:"minecraft:set_count",condition:"x"}] 1
item replace block ~ ~ ~ container.0 from entity @s weapon.mainhand [{type:"minecraft:set_count",count:3}]
loot give @s loot {pools:[{rolls:1,entries:[{type:"minecraft:tag",items:"#minecraft:planks",expand:true}],condition:{type:"minecraft:random_chance",chance:0.1}}]}
loot give @s loot minecraft:chests/simple_dungeon
execute if data storage inline:data {condition:"minecraft:reference",conditions:[]} run say no
$execute if predicate {type:"minecraft:random_chance",chance:$(chance)} run say macro
loot give @s loot {pools:[{rolls:{type:"minecraft:uniform",min:1,max:2},entries:[{type:"item",name:"stone",modifier:[{type:"set_count",count:{type:"minecraft:binomial",n:3,p:0.5}}]}]}]}
