execute as @a[nbt={Dimension:-1}] run say Dimension
kill @e[type=player,nbt=!{Dimension:0}]
execute if entity @s[nbt={OnGround:1b,Dimension:1}] run say end
scoreboard objectives add Dimension dummy
scoreboard players set @s Dimension 1
