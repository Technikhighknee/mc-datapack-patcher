execute as @a[nbt={Dimension:"minecraft:the_nether"}] run say Dimension
kill @e[type=player,nbt=!{Dimension:"minecraft:overworld"}]
execute if entity @s[nbt={OnGround:1b},predicate=datapack_patcher:entity_0abeab5b] run say end
scoreboard objectives add Dimension dummy
scoreboard players set @s Dimension 1
execute as @a at @s run function datapack_patcher:dimensions/main_1
execute as @a run function datapack_patcher:dimensions/main_2
execute as @a run function datapack_patcher:dimensions/main_3
execute if entity @s[predicate=datapack_patcher:entity_7160febe] run say nether
execute as @e[type=zombie,predicate=datapack_patcher:entity_7160febe] run say zombie
execute as @e[type=zombified_piglin,nbt={OnGround:1b},predicate=datapack_patcher:entity_7160febe] run say pigman
execute as @e[predicate=!datapack_patcher:all_ba793f61] run say somewhere
