data modify storage inventory:main items set from entity @s Inventory
execute as @a run data modify storage inventory:main items set from entity @s Inventory
data get storage inventory:main items[{Slot:103b}].id
data get entity @s Inventory[{Slot:-106b}].components."minecraft:custom_data".uses
execute if data entity @s Inventory[{id:"minecraft:iron_helmet"}] run say iron helmet
execute if entity @s[nbt={Inventory:[{id:"minecraft:compass"}]}] run say compass
execute if entity @s[nbt=!{Inventory:[{id:"minecraft:compass"}]}] run say no compass
execute if entity @s[nbt={Inventory:[{Slot:0b,id:"minecraft:compass"}]}] run say first slot
