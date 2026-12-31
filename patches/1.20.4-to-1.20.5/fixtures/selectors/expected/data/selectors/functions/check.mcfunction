execute as @e[type=pig,nbt={Saddle:1b}] run say Count:1b tag
execute if entity @s[nbt=!{OnGround:1b}] run say in the air
execute as @a[nbt={SelectedItem:{id:"minecraft:stick",components:{"minecraft:custom_data":{wand:1b}}}}] run function selectors:cast
execute as @a[nbt={Inventory:[{Slot:-106b,id:"minecraft:shield",count:1}]},tag=!Count] run say shield
kill @e[type=item,nbt={Item:{id:"minecraft:turtle_scute"}}]
execute as @e[type=item,nbt=!{Item:{components:{"minecraft:custom_model_data":3}}}] run kill @s
tag @e[type=item,nbt={Item:{id:"minecraft:diamond_sword",components:{"minecraft:enchantments":{levels:{"minecraft:sweeping_edge":3}}}}}] add sharp
execute if entity @a[nbt={SelectedItem:{components:{"minecraft:potion_contents":{potion:"minecraft:water"}}}}] run say water
execute if entity @e[type=horse,nbt={body_armor_item:{id:"minecraft:iron_horse_armor"}}] run say armored
execute if entity @s[nbt={active_effects:[{id:"minecraft:speed",amplifier:1b}]}] run say fast
