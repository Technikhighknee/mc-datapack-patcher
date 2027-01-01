execute as @e[nbt={Passengers:[{Dimension:-1}]}] run say hi
execute store result entity @s UUIDMost long 1 run scoreboard players get @s x
data get entity @e[type=wolf,limit=1] Angry
execute as @e[type=wolf,nbt={Angry:1b}] run say angry
summon wolf ~ ~ ~ {OwnerUUID:"Notch"}
kill @e[nbt={UUIDMost:1L}]
kill @e[type=wolf,nbt={OwnerUUID:""}]
fill ~ ~ ~ ~ ~ ~ stone replace cobblestone_wall[north=true]
