summon potion ~ ~ ~ {Item:{id:"minecraft:cauldron",Count:1b,tag:{CustomPotionEffects:[{Id:2,Duration:120}]}}}
data modify storage effects:data copy set from entity @s ActiveEffects
execute if data storage effects:data copy[{Id:1b}] run say fast
