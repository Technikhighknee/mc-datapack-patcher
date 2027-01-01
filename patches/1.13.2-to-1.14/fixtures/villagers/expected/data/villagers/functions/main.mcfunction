summon villager ~ ~ ~ {CustomName:'"Smith"',VillagerData:{profession:"minecraft:weaponsmith",level:5,type:"minecraft:plains"}}
summon minecraft:villager ~ ~ ~ {VillagerData:{profession:"minecraft:cartographer",level:1,type:"minecraft:plains"},Offers:{Recipes:[{buy:{id:"minecraft:paper",Count:1b},sell:{id:"minecraft:map",Count:1b},maxUses:5}]},Xp:1}
summon villager ~ ~ ~ {VillagerData:{profession:"minecraft:farmer",level:1,type:"minecraft:plains"},NoAI:1b,Xp:1}
summon villager ~ ~ ~ {VillagerData:{profession:"minecraft:nitwit",level:1,type:"minecraft:plains"}}
summon zombie_villager ~ ~ ~ {VillagerData:{profession:"minecraft:butcher",level:1,type:"minecraft:plains"}}
summon chicken ~ ~ ~ {Passengers:[{id:"minecraft:villager",VillagerData:{profession:"minecraft:leatherworker",level:3,type:"minecraft:plains"}}]}
summon villager ~ ~ ~ {CustomName:"\"Profession\""}
data merge entity @e[type=villager,limit=1] {VillagerData:{profession:"minecraft:cleric"}}
execute as @e[type=villager,nbt={VillagerData:{profession:"minecraft:toolsmith"}}] run say Profession
kill @e[type=villager,nbt=!{VillagerData:{profession:"minecraft:cleric"}}]
kill @e[type=zombie_villager,nbt=!{VillagerData:{profession:"minecraft:none"}},nbt=!{VillagerData:{profession:"minecraft:farmer"}},nbt=!{VillagerData:{profession:"minecraft:fisherman"}},nbt=!{VillagerData:{profession:"minecraft:shepherd"}},nbt=!{VillagerData:{profession:"minecraft:fletcher"}},nbt=!{VillagerData:{profession:"minecraft:librarian"}},nbt=!{VillagerData:{profession:"minecraft:cartographer"}},nbt=!{VillagerData:{profession:"minecraft:cleric"}},nbt=!{VillagerData:{profession:"minecraft:butcher"}},nbt=!{VillagerData:{profession:"minecraft:leatherworker"}},nbt=!{VillagerData:{profession:"minecraft:nitwit"}}]
scoreboard objectives add Profession dummy
scoreboard players set Career Profession 1
execute as @e[type=villager,nbt=!{VillagerData:{profession:"minecraft:none"}},nbt=!{VillagerData:{profession:"minecraft:farmer"}},nbt=!{VillagerData:{profession:"minecraft:fisherman"}},nbt=!{VillagerData:{profession:"minecraft:shepherd"}},nbt=!{VillagerData:{profession:"minecraft:fletcher"}},nbt=!{VillagerData:{profession:"minecraft:librarian"}},nbt=!{VillagerData:{profession:"minecraft:cartographer"}},nbt=!{VillagerData:{profession:"minecraft:cleric"}},nbt=!{VillagerData:{profession:"minecraft:butcher"}},nbt=!{VillagerData:{profession:"minecraft:leatherworker"}},nbt=!{VillagerData:{profession:"minecraft:nitwit"}}] run say hi
execute as @e[type=villager,nbt={NoAI:1b},nbt=!{VillagerData:{profession:"minecraft:none"}},nbt=!{VillagerData:{profession:"minecraft:farmer"}},nbt=!{VillagerData:{profession:"minecraft:fisherman"}},nbt=!{VillagerData:{profession:"minecraft:shepherd"}},nbt=!{VillagerData:{profession:"minecraft:fletcher"}},nbt=!{VillagerData:{profession:"minecraft:librarian"}},nbt=!{VillagerData:{profession:"minecraft:cartographer"}},nbt=!{VillagerData:{profession:"minecraft:cleric"}},nbt=!{VillagerData:{profession:"minecraft:butcher"}},nbt=!{VillagerData:{profession:"minecraft:leatherworker"}},nbt=!{VillagerData:{profession:"minecraft:nitwit"}}] run say hi
execute as @e[type=villager,nbt=!{VillagerData:{profession:"minecraft:armorer"}},nbt=!{VillagerData:{profession:"minecraft:weaponsmith"}},nbt=!{VillagerData:{profession:"minecraft:toolsmith"}}] run say hi
function datapack_patcher:villagers/main_1
execute as @e[type=villager] run function datapack_patcher:villagers/main_2
execute store result entity @e[type=villager,limit=1] VillagerData.level int 1 run scoreboard players get x Career
data get entity @e[type=villager,limit=1] VillagerData.profession
