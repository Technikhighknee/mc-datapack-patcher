summon zombified_piglin ~ ~ ~ {CustomName:'"zombie_pigman"'}
summon minecraft:chicken ~ ~ ~ {Passengers:[{id:"minecraft:zombified_piglin"}]}
give @s minecraft:zombified_piglin_spawn_egg{EntityTag:{id:"zombified_piglin"}} 2
clear @s zombified_piglin_spawn_egg
kill @e[type=minecraft:zombified_piglin,distance=..5]
kill @e[type=!zombified_piglin,tag=zombie_pigman]
playsound minecraft:entity.zombified_piglin.angry hostile @a
playsound minecraft:music.nether.nether_wastes music @a
stopsound @a * minecraft:entity.zombified_piglin.hurt
locate pillager_outpost
locate endcity
loot give @s loot minecraft:entities/zombified_piglin
scoreboard objectives add pigmen minecraft.killed:minecraft.zombified_piglin
setblock 0 64 0 spawner{SpawnData:{id:"minecraft:zombified_piglin"},SpawnPotentials:[{Weight:1,Entity:{id:"minecraft:zombified_piglin"}}]}
tellraw @a {"translate":"entity.minecraft.zombified_piglin"}
tag @s add zombie_pigman
scoreboard objectives add zombie_pigman dummy
say zombie_pigman and generic.maxHealth
