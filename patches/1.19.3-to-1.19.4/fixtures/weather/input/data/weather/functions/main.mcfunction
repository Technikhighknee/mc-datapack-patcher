weather rain 60
weather thunder 1000000
execute if score raining weather matches 1 run weather clear 0
weather clear
say weather rain 60
setblock ~ ~ ~ command_block{Command:"weather rain 20"}
title @a times 10 70 20
