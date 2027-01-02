data remove entity @s Item.components."minecraft:custom_name"
data remove entity @s Item.components."minecraft:lore"
data remove entity @s Item.components."minecraft:dyed_color"
data remove entity @s Item.components."minecraft:map_color"
data modify entity @s Item.components merge value {"minecraft:custom_name":'{"text":"a"}',"minecraft:dyed_color":{rgb:5}}
