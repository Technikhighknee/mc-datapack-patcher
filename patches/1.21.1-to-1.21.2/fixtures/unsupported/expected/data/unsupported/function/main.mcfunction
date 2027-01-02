data merge entity @e[type=#minecraft:boat,limit=1] {Type:"oak"}
data get block ~ ~ ~ lock.components."minecraft:custom_name"
data remove entity @s SelectedItem.components."minecraft:food"
clear @s *[food={nutrition:1,saturation:1}|damage=1]
say minecraft:food boat
playsound minecraft:item.goat_horn.play master @s
ride @s mount @e[type=minecraft:lightning_bolt,limit=1]
