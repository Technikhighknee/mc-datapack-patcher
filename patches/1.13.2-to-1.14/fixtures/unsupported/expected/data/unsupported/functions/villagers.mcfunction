execute as @e[type=villager,nbt={Profession:3}] run say hi
execute store result score #x Career run data get entity @s Career
execute store result entity @s Riches int 1 run seed
