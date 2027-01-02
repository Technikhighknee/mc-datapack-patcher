scoreboard players set @a[nbt={Inventory:[{Slot:-106b,id:"minecraft:totem_of_undying"}]},predicate=datapack_patcher:entity_6eda3892] example 1
execute as @a[tag=!example,nbt={SelectedItem:{}},predicate=datapack_patcher:entity_07210623] run say a
execute as @a unless entity @s[nbt={SelectedItem:{}},predicate=datapack_patcher:entity_95d49cd3] run say b
execute as @a[predicate=!datapack_patcher:all_e99fc2ec] run say c
execute as @e[nbt={HandItems:[{},{}]},predicate=datapack_patcher:entity_46b7eb11] run say d
execute as @e[nbt={ArmorItems:[{}]},predicate=datapack_patcher:entity_5d68d4a6] run say e
execute as @a[nbt={Inventory:[{Slot:3b}]},predicate=datapack_patcher:entity_fbc7a4cc] run say f
# No predicate knows the slots of trades and thrown items.
execute as @e[type=villager,nbt={Offers:{Recipes:[{sell:{}}]}},predicate=datapack_patcher:entity_6ace3e76] run say mending
execute as @e[type=ender_pearl,nbt={Item:{components:{"minecraft:custom_data":{special:1b}}}},predicate=datapack_patcher:entity_0e951498] run say pearl
# The game no longer stores that an item is not damaged.
execute as @a[nbt={SelectedItem:{}},predicate=datapack_patcher:entity_12a5ed9c] run say new tool
execute if data storage enchantment_tests:main Items[{id:"minecraft:wooden_pickaxe"}] run say pickaxe
execute if entity @e[type=item,nbt={Item:{id:"minecraft:air",count:1}}] run say never
