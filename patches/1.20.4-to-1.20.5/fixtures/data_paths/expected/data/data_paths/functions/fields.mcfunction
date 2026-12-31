data modify entity @e[type=bee,limit=1] hive_pos set value [I;1,2,3]
data modify block ~ ~ ~ patterns append value {pattern:"minecraft:creeper",color:"black"}
data modify block ~ ~ ~ profile set value {name:"Notch"}
data modify block ~ ~ ~ patterns set from block ~ ~1 ~ patterns
data modify entity @e[type=area_effect_cloud,limit=1] potion_contents.custom_effects append value {id:"minecraft:speed",duration:100}
data modify entity @e[type=area_effect_cloud,limit=1] Particle set value {type:"minecraft:block",block_state:"stone"}
data modify block ~ ~ ~ Items append value {Slot:3b,id:"minecraft:stick",count:1}
data modify entity @e[type=marker,limit=1] data.HivePos set value {X:1,Potion:"a"}
data modify entity @s HandItems[0] merge value {count:3}
