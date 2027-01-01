data remove entity @e[type=zombie,limit=1] equipment.mainhand
data remove entity @e[type=zombie,limit=1] equipment.offhand
data modify entity @e[type=zombie,limit=1] equipment.mainhand set from storage inventory:main hands[0]
data modify entity @e[type=zombie,limit=1] equipment.offhand set from storage inventory:main hands[1]
