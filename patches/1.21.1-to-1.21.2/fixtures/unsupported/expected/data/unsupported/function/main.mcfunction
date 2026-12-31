kill @e[type=chest_boat]
give @s chest[lock="Key"]
setblock ~ ~ ~ chest{Lock:"Key"}
data remove entity @s SelectedItem.components."minecraft:food"
clear @s *[food={nutrition:1,saturation:1}|damage=1]
say minecraft:food boat
