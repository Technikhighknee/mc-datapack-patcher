spawnpoint
spawnpoint @s ~ ~ ~
spawnpoint @a 10 64 -5 90 0
execute as @a at @s run spawnpoint @s ~ ~ ~ ~ 0
setworldspawn
setworldspawn 0 80 0
setworldspawn 0 80 0 -45.5 0
$setworldspawn $(x) $(y) $(z) $(yaw) 0
$spawnpoint @s $(position)
say spawnpoint @s 0 0 0 90
