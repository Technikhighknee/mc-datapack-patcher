execute as @a[nbt={Dimension:-1}] run say Dimension
kill @e[type=player,nbt=!{Dimension:0}]
execute if entity @s[nbt={OnGround:1b,Dimension:1}] run say end
scoreboard objectives add Dimension dummy
scoreboard players set @s Dimension 1
execute as @a at @s store result score @s Dimension run data get entity @s Dimension
execute as @a store success score @s Dimension store result score @s Dimension at @s if block ~ ~-1 ~ stone run data get entity @s Dimension 10
execute as @a run data modify storage dimensions:main last set from entity @s Dimension
execute if data entity @s {Dimension:-1} run say nether
execute as @e[type=zombie,nbt={Dimension:-1}] run say zombie
execute as @e[type=zombie_pigman,nbt={Dimension:-1,OnGround:1b}] run say pigman
execute as @e[nbt=!{Dimension:0,OnGround:1b}] run say somewhere
