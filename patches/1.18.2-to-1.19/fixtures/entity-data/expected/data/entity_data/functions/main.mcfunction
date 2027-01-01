summon cat ~ ~ ~ {variant:"minecraft:british_shorthair",CollarColor:3b}
execute if entity @e[type=cat,nbt={variant:"minecraft:all_black"}] run say CatType
summon painting ~ ~ ~ {variant:"minecraft:kebab",facing:2b}
summon item_frame ~ ~ ~ {Facing:1b,Item:{id:"minecraft:stick",Count:1b}}
execute as @a[nbt={ActiveEffects:[{Id:1,Amplifier:0b}]}] run say fast
give @s potion{CustomPotionEffects:[{Id:14,Duration:200}],display:{Name:'{"text":"Motive"}'}}
give @s suspicious_stew{Effects:[{EffectId:19,EffectDuration:100}]}
summon area_effect_cloud ~ ~ ~ {Effects:[{Id:2,Duration:100}]}
data merge storage entity_data:main {Id:1b,Effects:[]}
execute store result score @s time run data get entity @s ActiveEffects[{Id:1}].Duration
execute if data entity @s Inventory[{Slot:1b}] run say Id
data modify entity @e[type=cat,limit=1] variant set value "minecraft:siamese"
data modify entity @e[type=painting,limit=1] variant set value "minecraft:bomb"
give @s painting{EntityTag:{variant:"minecraft:kebab"}}
give @s suspicious_stew{Effects:[{EffectId:253,EffectDuration:100}]}
