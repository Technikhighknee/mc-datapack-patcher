data remove entity @e[type=zombie,limit=1] equipment.feet
data remove entity @e[type=zombie,limit=1] equipment.legs
data remove entity @e[type=zombie,limit=1] equipment.chest
data remove entity @e[type=zombie,limit=1] equipment.head
data modify entity @e[type=zombie,limit=1] equipment.feet set from entity @s equipment.feet
data modify entity @e[type=zombie,limit=1] equipment.legs set from entity @s equipment.legs
data modify entity @e[type=zombie,limit=1] equipment.chest set from entity @s equipment.chest
data modify entity @e[type=zombie,limit=1] equipment.head set from entity @s equipment.head
