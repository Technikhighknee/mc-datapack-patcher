execute as @e[type=wolf,nbt={AngerTime:0}] run say calm
data modify entity @s AngerTime set value 400
scoreboard objectives add AngerTime2 dummy
