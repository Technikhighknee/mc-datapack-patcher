scoreboard players set @a[nbt={Inventory:[{Slot:-106b,id:"minecraft:totem_of_undying"}]},predicate=datapack_patcher:entity_6eda3892] example 1
execute as @a[tag=!example,nbt={SelectedItem:{}},predicate=datapack_patcher:entity_07210623] run say a
execute as @a unless entity @s[nbt={SelectedItem:{}},predicate=datapack_patcher:entity_95d49cd3] run say b
execute as @a[predicate=!datapack_patcher:all_e99fc2ec] run say c
execute as @e[nbt={HandItems:[{},{}]},predicate=datapack_patcher:entity_46b7eb11] run say d
execute as @e[nbt={ArmorItems:[{}]},predicate=datapack_patcher:entity_5d68d4a6] run say e
execute as @a[nbt={Inventory:[{Slot:3b}]},predicate=datapack_patcher:entity_fbc7a4cc] run say f
