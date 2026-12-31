summon zombie ~ ~ ~ {ActiveEffects:[{Id:14b,Amplifier:0b,Duration:999999,ShowParticles:0b,HiddenEffect:{Id:1,Amplifier:1b,Duration:20}}],Tags:["Effects"]}
summon area_effect_cloud ~ ~ ~ {Duration:100,Radius:2f,Effects:[{Id:10,Amplifier:1b,Duration:200,Ambient:1b,ShowIcon:0b}]}
summon arrow ~ ~ ~ {CustomPotionEffects:[{Id:20,Duration:40}],Passengers:[{id:"minecraft:mooshroom",Type:"brown",EffectId:1b,EffectDuration:100}]}
give @s potion{CustomPotionEffects:[{Id:8,Amplifier:3b,Duration:200}],CustomPotionColor:123}
give @s suspicious_stew{Effects:[{EffectId:23b,EffectDuration:60}]}
setblock ~ ~ ~ beacon{Primary:1,Secondary:10,Levels:4}
execute as @a[nbt={ActiveEffects:[{Id:1}]}] run say Effects:[{Id:1}]
execute if entity @s[nbt=!{ActiveEffects:[{Id:14b,Amplifier:0b}]}] run effect clear @s
execute store result score @s time run data get entity @s ActiveEffects[{Id:5}].Duration
data modify entity @e[type=zombie,limit=1] ActiveEffects append value {Id:12b,Duration:100}
data modify entity @e[type=zombie,limit=1] ActiveEffects[0].Amplifier set value 2b
data remove entity @e[type=area_effect_cloud,limit=1] Effects[0]
data get entity @s SelectedItem.tag.CustomPotionEffects[0].Duration
data modify storage effects:data Effects set value [{name:"spin",Level:1}]
data get storage effects:data Effects[0].Id
tellraw @s {"nbt":"ActiveEffects[0].Duration","entity":"@s"}
effect give @s minecraft:speed 10
summon marker ~ ~ ~ {data:{Primary:3,Effects:[1,2]}}
