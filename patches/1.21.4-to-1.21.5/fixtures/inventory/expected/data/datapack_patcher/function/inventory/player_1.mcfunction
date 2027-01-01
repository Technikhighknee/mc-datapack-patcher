data modify storage inventory:main items set from entity @s Inventory
execute if data entity @s equipment.feet run data modify storage inventory:main items append value {Slot:100b}
execute if data entity @s equipment.feet run data modify storage inventory:main items[-1] merge from entity @s equipment.feet
execute if data entity @s equipment.legs run data modify storage inventory:main items append value {Slot:101b}
execute if data entity @s equipment.legs run data modify storage inventory:main items[-1] merge from entity @s equipment.legs
execute if data entity @s equipment.chest run data modify storage inventory:main items append value {Slot:102b}
execute if data entity @s equipment.chest run data modify storage inventory:main items[-1] merge from entity @s equipment.chest
execute if data entity @s equipment.head run data modify storage inventory:main items append value {Slot:103b}
execute if data entity @s equipment.head run data modify storage inventory:main items[-1] merge from entity @s equipment.head
execute if data entity @s equipment.offhand run data modify storage inventory:main items append value {Slot:-106b}
execute if data entity @s equipment.offhand run data modify storage inventory:main items[-1] merge from entity @s equipment.offhand
