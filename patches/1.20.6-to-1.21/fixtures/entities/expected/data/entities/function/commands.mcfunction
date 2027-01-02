data get entity @s attributes[{id:"generic.armor"}].modifiers[{id:"minecraft:00000001-0000-0002-0000-000300000004"}].amount
data modify entity @s attributes[0].modifiers[0].operation set value "add_multiplied_base"
data remove entity @s SelectedItem.components."minecraft:attribute_modifiers".modifiers[{id:"minecraft:00000001-0000-0002-0000-000300000004"}]
summon fireball ~ ~ ~ {acceleration_power:0.1d,Motion:[0d,0.001d,0d]}
summon fireball ~ ~ ~ {Motion:[0.0,-1.0,0.0],acceleration_power:0.1d}
data merge entity @e[type=fireball,limit=1] {acceleration_power:0d}
execute if entity @e[type=arrow,nbt={weapon:{id:"minecraft:crossbow"}}] run say a
summon arrow ~ ~ ~ {weapon:{id:"minecraft:crossbow",count:1}}
playsound block.trial_spawner.ominous_activate master @s

kill @e[type=arrow,predicate=!datapack_patcher:all_74c7d56f]
