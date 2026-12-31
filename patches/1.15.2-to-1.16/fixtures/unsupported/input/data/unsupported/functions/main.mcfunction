execute store result score @s x run data get entity @s UUIDMost
execute store result score @s x run data get entity @s Dimension
data modify entity @s Anger set value 100s
data get entity @s Leash.UUIDLeast
execute as @e[type=zombie,nbt={Dimension:-1}] run say hi
summon wolf ~ ~ ~ {Angry:1b}
summon wolf ~ ~ ~ {OwnerUUID:"Notch"}
kill @e[nbt={UUIDMost:1L}]
execute if block ~ ~ ~ cobblestone_wall[north=true] run say connected
advancement grant @s only minecraft:husbandry/break_diamond_hoe
