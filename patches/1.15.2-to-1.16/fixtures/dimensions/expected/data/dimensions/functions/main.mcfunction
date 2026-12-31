execute as @a[nbt={Dimension:"minecraft:the_nether"}] run say Dimension
kill @e[type=player,nbt=!{Dimension:"minecraft:overworld"}]
execute if entity @s[nbt={OnGround:1b,Dimension:"minecraft:the_end"}] run say end
scoreboard objectives add Dimension dummy
scoreboard players set @s Dimension 1
