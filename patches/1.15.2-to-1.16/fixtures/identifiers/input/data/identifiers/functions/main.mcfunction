summon zombie_pigman ~ ~ ~ {CustomName:'"zombie_pigman"'}
summon minecraft:chicken ~ ~ ~ {Passengers:[{id:"minecraft:zombie_pigman"}]}
give @s minecraft:zombie_pigman_spawn_egg{EntityTag:{id:"zombie_pigman"}} 2
clear @s zombie_pigman_spawn_egg
kill @e[type=minecraft:zombie_pigman,distance=..5]
kill @e[type=!zombie_pigman,tag=zombie_pigman]
playsound minecraft:entity.zombie_pigman.angry hostile @a
playsound minecraft:music.nether music @a
stopsound @a * minecraft:entity.zombie_pigman.hurt
locate Pillager_Outpost
locate EndCity
loot give @s loot minecraft:entities/zombie_pigman
scoreboard objectives add pigmen minecraft.killed:minecraft.zombie_pigman
setblock 0 64 0 spawner{SpawnData:{id:"minecraft:zombie_pigman"},SpawnPotentials:[{Weight:1,Entity:{id:"minecraft:zombie_pigman"}}]}
tellraw @a {"translate":"entity.minecraft.zombie_pigman"}
tag @s add zombie_pigman
scoreboard objectives add zombie_pigman dummy
say zombie_pigman and generic.maxHealth
