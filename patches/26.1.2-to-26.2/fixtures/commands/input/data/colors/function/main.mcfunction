team modify blue color DarkPurple
team modify red color dark_red
team modify none color Reset
team modify red displayName "DarkRed"
$team modify $(team) color $(color)
waypoint modify @s color lightpurple
waypoint modify @s color hex FF00AA
execute if block ~ ~ ~ #minecraft:concrete_powder run setblock ~ ~ ~ minecraft:white_concrete_powder
fill ~ ~ ~ ~ ~ ~ air replace #concrete_powder
say DarkPurple #concrete_powder
