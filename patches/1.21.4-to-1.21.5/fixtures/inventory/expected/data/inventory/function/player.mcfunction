function datapack_patcher:inventory/player_1
execute as @a run function datapack_patcher:inventory/player_1
data get storage inventory:main items[{Slot:103b}].id
data get entity @s equipment.offhand.components."minecraft:custom_data".uses
execute if entity @s[predicate=datapack_patcher:inventory_iron_helmet_50b4e517] run say iron helmet
execute if entity @s[predicate=datapack_patcher:inventory_compass_2366a842] run say compass
execute if entity @s[predicate=!datapack_patcher:inventory_compass_2366a842] run say no compass
execute if entity @s[nbt={Inventory:[{Slot:0b,id:"minecraft:compass"}]}] run say first slot
