kill @e[type=villager,nbt=!{Profession:3,NoAI:1b}]
execute store result entity @e[type=villager,limit=1] Profession int 1 run scoreboard players get x y
execute store result entity @e[type=villager,limit=1] Riches int 1 run seed
data get entity @e[type=villager,limit=1] Willing
data merge entity @e[type=#datapack_patcher:ocelot,limit=1] {CatType:3}
