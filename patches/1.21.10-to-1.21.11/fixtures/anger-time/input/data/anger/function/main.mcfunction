execute as @e[type=wolf,nbt={AngerTime:0}] run say calm
data modify entity @s AngerTime set value 400
scoreboard objectives add AngerTime2 dummy
execute as @e[type=polar_bear] at @s if entity @p[distance=..5] run data merge entity @s {AngerTime:600,AngryAt:[I;1,2,3,4]}
execute store result entity @e[type=bee,limit=1] AngerTime int 20 run scoreboard players get seconds AngerTime2
execute if entity @e[type=enderman,nbt=!{AngerTime:0}] run say angry
