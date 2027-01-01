team modify blue color dark_purple
team modify red color dark_red
team modify none color reset
team modify red displayName "DarkRed"
$team modify $(team) color $(color)
waypoint modify @s color light_purple
waypoint modify @s color hex FF00AA
execute if block ~ ~ ~ #minecraft:concrete_powders run setblock ~ ~ ~ minecraft:white_concrete_powder
fill ~ ~ ~ ~ ~ ~ air replace #concrete_powders
say DarkPurple #concrete_powder
summon sheep ~ ~ ~ {Sheared:1b}
give @s red_bed[custom_name="Bed"]
