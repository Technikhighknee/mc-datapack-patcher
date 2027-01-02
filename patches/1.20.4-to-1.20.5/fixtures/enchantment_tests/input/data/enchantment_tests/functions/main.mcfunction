scoreboard players set @a[nbt={Inventory:[{Slot:-106b,id:"minecraft:totem_of_undying",tag:{Enchantments:[{id:"minecraft:infinity"}]}}]}] example 1
execute as @a[tag=!example,nbt={SelectedItem:{tag:{Enchantments:[{id:"minecraft:channeling"}]}}}] run say a
execute as @a unless entity @s[nbt={SelectedItem:{tag:{Enchantments:[{id:"minecraft:silk_touch"}]}}}] run say b
execute as @a[nbt=!{SelectedItem:{tag:{example:1b,Enchantments:[{id:"minecraft:silk_touch"}]}}}] run say c
execute as @e[nbt={HandItems:[{},{tag:{Enchantments:[{id:"minecraft:silk_touch"}]}}]}] run say d
execute as @e[nbt={ArmorItems:[{tag:{Enchantments:[{id:"minecraft:silk_touch"},{id:"protection",lvl:2s}]}}]}] run say e
execute as @a[nbt={Inventory:[{Slot:3b,tag:{StoredEnchantments:[{id:"minecraft:mending"}]}}]}] run say f
# No predicate knows the slots of trades and thrown items.
execute as @e[type=villager,nbt={Offers:{Recipes:[{sell:{tag:{StoredEnchantments:[{id:"minecraft:mending"}]}}}]}}] run say mending
execute as @e[type=ender_pearl,nbt={Item:{tag:{special:1b,Enchantments:[{id:"minecraft:unbreaking"}]}}}] run say pearl
# The game no longer stores that an item is not damaged.
execute as @a[nbt={SelectedItem:{tag:{Damage:0}}}] run say new tool
execute if data storage enchantment_tests:main Items[{id:"minecraft:wooden_pickaxe",tag:{Damage:0}}] run say pickaxe
execute if entity @e[type=item,nbt={Item:{id:"minecraft:air",Count:1b}}] run say never
