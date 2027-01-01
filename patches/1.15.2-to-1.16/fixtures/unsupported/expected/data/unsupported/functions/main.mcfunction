execute as @e[nbt={Passengers:[{Dimension:-1}]}] run say hi
execute store result entity @s UUID long 1 run scoreboard players get @s x
data get entity @e[type=wolf,limit=1] AngerTime
execute as @e[type=wolf,nbt={AngerTime:1b}] run say angry
summon wolf ~ ~ ~ {OwnerUUID:"Notch"}
kill @e[nbt={UUIDMost:1L}]
kill @e[type=wolf,nbt={OwnerUUID:""}]
fill ~ ~ ~ ~ ~ ~ stone replace cobblestone_wall[north=true]
