summon villager ~ ~ ~ {CustomName:"\"Smith\"",Profession:3,Career:2,CareerLevel:42}
summon minecraft:villager ~ ~ ~ {Profession:1,Career:2,Offers:{Recipes:[{buy:{id:"minecraft:paper",Count:1b},sell:{id:"minecraft:map",Count:1b},maxUses:5}]}}
summon villager ~ ~ ~ {Profession:0,NoAI:1b}
summon villager ~ ~ ~ {Profession:5}
summon zombie_villager ~ ~ ~ {Profession:4}
summon chicken ~ ~ ~ {Passengers:[{id:"minecraft:villager",Profession:4,Career:2,CareerLevel:3}]}
summon villager ~ ~ ~ {CustomName:"\"Profession\""}
data merge entity @e[type=villager,limit=1] {Profession:2}
execute as @e[type=villager,nbt={Profession:3,Career:3}] run say Profession
kill @e[type=villager,nbt=!{Profession:2}]
kill @e[type=zombie_villager,nbt={Profession:3}]
scoreboard objectives add Profession dummy
scoreboard players set Career Profession 1
