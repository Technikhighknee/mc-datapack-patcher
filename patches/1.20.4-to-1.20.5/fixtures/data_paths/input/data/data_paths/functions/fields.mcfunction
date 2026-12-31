data modify entity @e[type=bee,limit=1] HivePos set value {X:1,Y:2,Z:3}
data modify block ~ ~ ~ Patterns append value {Pattern:"cre",Color:15}
data modify block ~ ~ ~ SkullOwner set value {Name:"Notch"}
data modify block ~ ~ ~ Patterns set from block ~ ~1 ~ Patterns
data modify entity @e[type=area_effect_cloud,limit=1] effects append value {id:"minecraft:speed",duration:100}
data modify entity @e[type=area_effect_cloud,limit=1] Particle set value "block stone"
data modify block ~ ~ ~ Items append value {Slot:3b,id:"minecraft:stick",Count:1b}
data modify entity @e[type=marker,limit=1] data.HivePos set value {X:1,Potion:"a"}
data modify entity @s HandItems[0] merge value {Count:3b}
