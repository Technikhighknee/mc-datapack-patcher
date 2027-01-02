scoreboard players set @a[nbt={Inventory:[{Slot:-106b,id:"minecraft:totem_of_undying",tag:{Enchantments:[{id:"minecraft:infinity"}]}}]}] example 1
execute as @a[tag=!example,nbt={SelectedItem:{tag:{Enchantments:[{id:"minecraft:channeling"}]}}}] run say a
execute as @a unless entity @s[nbt={SelectedItem:{tag:{Enchantments:[{id:"minecraft:silk_touch"}]}}}] run say b
execute as @a[nbt=!{SelectedItem:{tag:{example:1b,Enchantments:[{id:"minecraft:silk_touch"}]}}}] run say c
execute as @e[nbt={HandItems:[{},{tag:{Enchantments:[{id:"minecraft:silk_touch"}]}}]}] run say d
execute as @e[nbt={ArmorItems:[{tag:{Enchantments:[{id:"minecraft:silk_touch"},{id:"protection",lvl:2s}]}}]}] run say e
execute as @a[nbt={Inventory:[{Slot:3b,tag:{StoredEnchantments:[{id:"minecraft:mending"}]}}]}] run say f
