summon area_effect_cloud ~ ~ ~ {custom_particle:{type:"minecraft:flame"},Radius:2f,Duration:40}
summon minecraft:area_effect_cloud ~ ~ ~ {potion_contents:{potion:"minecraft:poison"}}
summon area_effect_cloud ~ ~ ~ {custom_particle:{type:"entity_effect",color:[1f,0f,0f,1f]}}
$summon area_effect_cloud ~ ~ ~ {custom_particle:{type:"block",block_state:"$(block)"},Duration:$(time)}
summon armor_stand ~ ~ ~ {Passengers:[{id:"minecraft:area_effect_cloud",custom_particle:{type:"minecraft:smoke"}}]}
data merge entity @e[type=area_effect_cloud,limit=1] {custom_particle:{type:"minecraft:flame"}}
data modify entity @e[type=area_effect_cloud,limit=1] custom_particle set value {type:"minecraft:flame"}
execute if data entity @s custom_particle.type run say custom
execute as @e[type=area_effect_cloud,nbt={custom_particle:{type:"minecraft:flame"}}] run say flame
data modify storage cloud:data Particle set value {Particle:"custom"}
summon marker ~ ~ ~ {data:{Particle:{type:"minecraft:flame"}}}
say {Particle:{type:"minecraft:flame"}}
