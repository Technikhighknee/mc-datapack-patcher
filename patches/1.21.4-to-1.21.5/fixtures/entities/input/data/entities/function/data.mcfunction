execute store result score @s fall run data get entity @s FallDistance
data get entity @s HandItems[1].id
data modify entity @e[limit=1] ArmorItems[3] set from entity @s SelectedItem
data modify entity @e[limit=1] ArmorItems[3].components."minecraft:dyed_color".rgb set value 5
execute if data entity @s Inventory[{Slot:103b}] run say hat
execute if data entity @s Inventory[{Slot:-106b,id:"minecraft:shield"}].components run say shield
execute if data entity @s Inventory[{Slot:1b}] run say slot
execute as @a[nbt={Inventory:[{Slot:102b,id:"minecraft:elytra"},{Slot:0b}]}] run say elytra
execute as @e[type=zombie,nbt={ArmorItems:[{id:"minecraft:iron_helmet"}]}] run say helmet
execute as @e[nbt={HandItems:[{id:"minecraft:bow"}]}] run say bow
execute as @e[type=!potion,nbt=!{Saddle:1b}] run say none
data merge entity @s {HandItems:[{id:"stick",count:1},{}]}
item replace entity @s horse.saddle with saddle
tellraw @a {"nbt":"HandItems[0].id","entity":"@s"}
execute if entity @s[advancements={minecraft:nether/use_lodestone=true}] run say lodestone
advancement grant @s only minecraft:nether/use_lodestone
data get storage entities:temp HandItems[0]
function entities:summon with entity @s HandItems[0].components."minecraft:custom_data"
scoreboard players set FallDistance fall 1

# The slot is unknown, and nothing tells that a saddle is missing.
execute as @e[type=armor_stand,nbt=!{ArmorItems:[{components:{"minecraft:custom_data":{level:3}}}]}] run say other level
execute as @e[type=pig,nbt={Saddle:0b}] run say no saddle
# Any entry of the old lists can match, also inside of items.
execute if data entity @s ArmorItems[].id run say armor
execute unless data entity @s HandItems[{id:"minecraft:bow"}] run say no bow
data get entity @s Item.components."minecraft:entity_data".ArmorItems[3].components."minecraft:custom_data".channel
execute if data entity @s ArmorItems run data modify entity @e[type=zombie,limit=1] ArmorItems set from entity @s ArmorItems
