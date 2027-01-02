execute as @e[type=wolf,nbt={anger_end_time:-1L}] run say calm
function datapack_patcher:anger/main_1
scoreboard objectives add AngerTime2 dummy
execute as @e[type=polar_bear] at @s if entity @p[distance=..5] run function datapack_patcher:anger/main_2
function datapack_patcher:anger/main_3
execute if entity @e[type=enderman,nbt=!{anger_end_time:-1L}] run say angry
