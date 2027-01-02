data get entity @s Attributes[{Name:"generic.armor"}].Modifiers[{UUID:[I;1,2,3,4]}].Amount
data modify entity @s Attributes[0].Modifiers[0].Operation set value 1
data remove entity @s SelectedItem.components."minecraft:attribute_modifiers".modifiers[{uuid:[I;1,2,3,4]}]
summon fireball ~ ~ ~ {power:[0.0,0.1,0.0]}
summon fireball ~ ~ ~ {power:[0.0,-0.1,0.0],Motion:[0.0,-1.0,0.0]}
data merge entity @e[type=fireball,limit=1] {power:[0.0,0.0,0.0]}
execute if entity @e[type=arrow,nbt={ShotFromCrossbow:1b}] run say a
summon arrow ~ ~ ~ {ShotFromCrossbow:1b}
playsound block.trial_spawner.charge_activate master @s

kill @e[type=arrow,nbt=!{ShotFromCrossbow:0b,inGround:1b}]
