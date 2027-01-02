data remove storage datapack_patcher:anger AngerTime
execute store result storage datapack_patcher:anger AngerTime int 20 run scoreboard players get seconds AngerTime2
execute as @e[type=bee,limit=1] run function datapack_patcher:anger/start
