execute store result score @s fall run data get entity @s fall_distance
data get entity @s equipment.offhand.id
data modify entity @e[limit=1] equipment.head set from entity @s SelectedItem
data modify entity @e[limit=1] equipment.head.components."minecraft:dyed_color" set value 5
execute if data entity @s equipment.head run say hat
execute if data entity @s equipment.offhand{id:"minecraft:shield"}.components run say shield
execute if data entity @s Inventory[{Slot:1b}] run say slot
execute as @a[nbt={Inventory:[{Slot:0b}],equipment:{chest:{id:"minecraft:elytra"}}}] run say elytra
execute as @e[type=zombie,nbt={equipment:{head:{id:"minecraft:iron_helmet"}}}] run say helmet
execute as @e[predicate=datapack_patcher:entity_b6232bb2] run say bow
execute as @e[type=!#datapack_patcher:potion,nbt=!{equipment:{saddle:{id:"minecraft:saddle"}}}] run say none
function datapack_patcher:entities/data_1
item replace entity @s saddle with saddle
tellraw @a {"nbt":"equipment.mainhand.id","entity":"@s"}
execute if entity @s[advancements={minecraft:adventure/use_lodestone=true}] run say lodestone
advancement grant @s only minecraft:adventure/use_lodestone
data get storage entities:temp HandItems[0]
function entities:summon with entity @s equipment.mainhand.components."minecraft:custom_data"
scoreboard players set FallDistance fall 1

# The slot is unknown, and nothing tells that a saddle is missing.
execute as @e[type=armor_stand,predicate=!datapack_patcher:entity_c4cb7728] run say other level
execute as @e[type=pig,predicate=datapack_patcher:entity_47d5d3d5] run say no saddle
# Any entry of the old lists can match, also inside of items.
execute if function datapack_patcher:entities/data_2 run say armor
execute unless function datapack_patcher:entities/data_3 run say no bow
data get entity @s Item.components."minecraft:entity_data".equipment.head.components."minecraft:custom_data".channel
execute if function datapack_patcher:entities/data_4 run function datapack_patcher:entities/data_5
