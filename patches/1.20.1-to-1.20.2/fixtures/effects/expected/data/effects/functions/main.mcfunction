summon zombie ~ ~ ~ {active_effects:[{id:"minecraft:invisibility",amplifier:0b,duration:999999,show_particles:0b,hidden_effect:{id:"minecraft:speed",amplifier:1b,duration:20}}],Tags:["Effects"]}
summon area_effect_cloud ~ ~ ~ {Duration:100,Radius:2f,effects:[{id:"minecraft:regeneration",amplifier:1b,duration:200,ambient:1b,show_icon:0b}]}
summon arrow ~ ~ ~ {custom_potion_effects:[{id:"minecraft:wither",duration:40}],Passengers:[{id:"minecraft:mooshroom",Type:"brown",stew_effects:[{id:"minecraft:speed",duration:100}]}]}
give @s potion{custom_potion_effects:[{id:"minecraft:jump_boost",amplifier:3b,duration:200}],CustomPotionColor:123}
give @s suspicious_stew{effects:[{id:"minecraft:saturation",duration:60}]}
setblock ~ ~ ~ beacon{primary_effect:"minecraft:speed",secondary_effect:"minecraft:regeneration",Levels:4}
execute as @a[nbt={active_effects:[{id:"minecraft:speed"}]}] run say Effects:[{Id:1}]
execute if entity @s[nbt=!{active_effects:[{id:"minecraft:invisibility",amplifier:0b}]}] run effect clear @s
execute store result score @s time run data get entity @s active_effects[{id:"minecraft:strength"}].duration
data modify entity @e[type=zombie,limit=1] active_effects append value {id:"minecraft:fire_resistance",duration:100}
data modify entity @e[type=zombie,limit=1] active_effects[0].amplifier set value 2b
data remove entity @e[type=area_effect_cloud,limit=1] effects[0]
data get entity @s SelectedItem.tag.custom_potion_effects[0].duration
data modify storage effects:data Effects set value [{name:"spin",Level:1}]
data get storage effects:data Effects[0].Id
tellraw @s {"nbt":"active_effects[0].duration","entity":"@s"}
effect give @s minecraft:speed 10
summon marker ~ ~ ~ {data:{Primary:3,Effects:[1,2]}}
