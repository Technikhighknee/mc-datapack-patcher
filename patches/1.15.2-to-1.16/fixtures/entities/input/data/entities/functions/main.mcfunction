summon potion ~ ~ ~ {Potion:{id:"minecraft:lingering_potion",Count:1b,tag:{Potion:"minecraft:poison"}}}
data modify entity @e[type=potion,limit=1] Potion.tag.Potion set value "minecraft:poison"
summon fireball ~ ~ ~ {direction:[0.0,-1.0,0.0],ExplosionPower:3,power:[0.0,-0.1,0.0]}
data get entity @e[type=fireball,limit=1] direction[1]
summon wolf ~ ~ ~ {Angry:1b}
execute as @e[type=wolf,nbt={Angry:0b}] run say calm
data modify entity @e[type=wolf,limit=1] Angry set value 0b
data modify entity @e[type=bee,limit=1] Anger set value 100
summon zombie_pigman ~ ~ ~ {Anger:100s}
