execute store result score @s fall run data get entity @s fall_distance
data get entity @s equipment.offhand.id
data modify entity @e[limit=1] equipment.head set from entity @s SelectedItem
data modify entity @e[limit=1] equipment.head.components."minecraft:dyed_color" set value 5
execute if data entity @s equipment.head run say hat
execute if data entity @s equipment.offhand{id:"minecraft:shield"}.components run say shield
execute if data entity @s Inventory[{Slot:1b}] run say slot
execute as @a[nbt={Inventory:[{Slot:0b}],equipment:{chest:{id:"minecraft:elytra"}}}] run say elytra
execute as @e[type=zombie,nbt={equipment:{head:{id:"minecraft:iron_helmet"}}}] run say helmet
execute as @e[nbt={equipment:{mainhand:{id:"minecraft:bow"}}}] run say bow
execute as @e[type=!minecraft:splash_potion,type=!minecraft:lingering_potion,nbt=!{equipment:{saddle:{id:"minecraft:saddle"}}}] run say none
data merge entity @s {equipment:{mainhand:{id:"stick",count:1}}}
item replace entity @s saddle with saddle
tellraw @a {"nbt":"equipment.mainhand.id","entity":"@s"}
execute if entity @s[advancements={minecraft:adventure/use_lodestone=true}] run say lodestone
advancement grant @s only minecraft:adventure/use_lodestone
data get storage entities:temp HandItems[0]
function entities:summon with entity @s equipment.mainhand.components."minecraft:custom_data"
scoreboard players set FallDistance fall 1
