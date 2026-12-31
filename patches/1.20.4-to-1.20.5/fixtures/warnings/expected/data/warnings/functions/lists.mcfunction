execute if entity @a[nbt={SelectedItem:{components:{"minecraft:custom_data":{codes:[I;1,2],names:["a"]}}}}] run say yes
clear @s stick[custom_data~{flags:[B;1b]}]
give @s stick[custom_data={codes:[1,2]}]
