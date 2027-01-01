summon tnt ~ ~ ~ {Fuse:80s}
summon creeper ~ ~ ~ {Fuse:10s,Passengers:[{id:"minecraft:tnt",Fuse:40s}]}
summon minecraft:trident ~ ~ ~ {Trident:{id:"minecraft:trident",Count:1b}}
data merge entity @e[type=tnt,limit=1] {Fuse:0s}
data merge entity @e[type=creeper,limit=1] {Fuse:0s}
data modify entity @e[type=minecraft:tnt,limit=1] Fuse set value 5s
data get entity @e[type=trident,limit=1] Trident.tag.Damage
execute as @e[type=tnt,nbt={Fuse:1s}] run say Fuse
execute as @e[type=creeper] store result score @s fuse run data get entity @s Fuse
data modify storage projectiles:data Fuse set value 5
data merge entity @s {Fuse:5s}
