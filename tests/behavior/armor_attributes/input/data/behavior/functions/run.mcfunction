summon zombie 0 100 1 {NoGravity:1b,NoAI:1b,Silent:1b,Tags:["plain"]}
item replace entity @e[type=zombie,tag=plain] armor.head with diamond_helmet
attribute @e[type=zombie,tag=plain,limit=1] minecraft:generic.armor base set 1
summon zombie 1 100 1 {NoGravity:1b,NoAI:1b,Silent:1b,Tags:["hidden"]}
item replace entity @e[type=zombie,tag=hidden] armor.head with diamond_helmet{HideFlags:2}
attribute @e[type=zombie,tag=hidden,limit=1] minecraft:generic.armor base set 1
summon zombie 2 100 1 {NoGravity:1b,NoAI:1b,Silent:1b,Tags:["empty"]}
item replace entity @e[type=zombie,tag=empty] armor.head with diamond_helmet{AttributeModifiers:[]}
attribute @e[type=zombie,tag=empty,limit=1] minecraft:generic.armor base set 1
summon zombie 3 100 1 {NoGravity:1b,NoAI:1b,Silent:1b,Tags:["turtle"]}
item replace entity @e[type=zombie,tag=turtle] armor.head with turtle_helmet{HideFlags:2}
attribute @e[type=zombie,tag=turtle,limit=1] minecraft:generic.armor base set 1
summon zombie 5 100 1 {NoGravity:1b,NoAI:1b,Silent:1b,Tags:["sword"]}
item replace entity @e[type=zombie,tag=sword] weapon.mainhand with diamond_sword
attribute @e[type=zombie,tag=sword,limit=1] minecraft:generic.attack_damage base set 1
summon zombie 6 100 1 {NoGravity:1b,NoAI:1b,Silent:1b,Tags:["sword_hidden"]}
item replace entity @e[type=zombie,tag=sword_hidden] weapon.mainhand with diamond_sword{HideFlags:2}
attribute @e[type=zombie,tag=sword_hidden,limit=1] minecraft:generic.attack_damage base set 1
summon zombie 7 100 1 {NoGravity:1b,NoAI:1b,Silent:1b,Tags:["sword_empty"]}
item replace entity @e[type=zombie,tag=sword_empty] weapon.mainhand with diamond_sword{AttributeModifiers:[]}
attribute @e[type=zombie,tag=sword_empty,limit=1] minecraft:generic.attack_damage base set 1
schedule function behavior:read 10t
