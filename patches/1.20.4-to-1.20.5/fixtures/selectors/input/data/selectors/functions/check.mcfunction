execute as @e[type=pig,nbt={Saddle:1b}] run say Count:1b tag
execute if entity @s[nbt=!{OnGround:1b}] run say in the air
execute as @a[nbt={SelectedItem:{id:"minecraft:stick",tag:{wand:1b}}}] run function selectors:cast
execute as @a[nbt={Inventory:[{Slot:-106b,id:"minecraft:shield",Count:1b}]},tag=!Count] run say shield
kill @e[type=item,nbt={Item:{id:"minecraft:scute"}}]
execute as @e[type=item,nbt=!{Item:{tag:{CustomModelData:3}}}] run kill @s
tag @e[type=item,nbt={Item:{id:"minecraft:diamond_sword",tag:{Enchantments:[{id:"minecraft:sweeping",lvl:3s}]}}}] add sharp
execute if entity @a[nbt={SelectedItem:{tag:{Potion:"minecraft:water"}}}] run say water
execute if entity @e[type=horse,nbt={ArmorItem:{id:"minecraft:iron_horse_armor"}}] run say armored
execute if entity @s[nbt={active_effects:[{id:"minecraft:speed",amplifier:1b}]}] run say fast
