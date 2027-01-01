summon potion ~ ~ ~ {Item:{id:"minecraft:cauldron",Count:1b,tag:{custom_potion_effects:[{id:"minecraft:slowness",duration:120}]}}}
data modify storage effects:data copy set from entity @s active_effects
execute if data storage effects:data copy[{id:"minecraft:speed"}] run say fast
