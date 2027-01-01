summon potion ~ ~ ~ {Item:{id:"minecraft:lingering_potion",Count:1b,tag:{Potion:"minecraft:poison"}}}
data modify entity @e[type=potion,limit=1] Item.tag.Potion set value "minecraft:poison"
summon fireball ~ ~ ~ {ExplosionPower:3,power:[0.0,-0.1,0.0],Motion:[0.0,-1.0,0.0]}
data get entity @e[type=fireball,limit=1] Motion[1]
summon wolf ~ ~ ~ {AngerTime:2147483647}
execute as @e[type=wolf,nbt={AngerTime:0}] run say calm
data modify entity @e[type=wolf,limit=1] AngerTime set value 0
data modify entity @e[type=bee,limit=1] AngerTime set value 100
summon zombified_piglin ~ ~ ~ {AngerTime:100}
