time of minecraft:overworld set 1000
time of minecraft:overworld set 6000
execute in minecraft:the_nether run time of minecraft:overworld set 18000
time of minecraft:overworld set 6000
time of minecraft:overworld add 1d
execute store result score #now timer run time of minecraft:overworld query minecraft:day
execute store result score #days timer run time of minecraft:overworld query minecraft:day repetition
time query gametime
$time of minecraft:overworld set $(time)
say time set day
scoreboard players set time timer 5
execute if predicate {condition:"minecraft:time_check",value:{max:12000},period:24000,clock:"minecraft:overworld"} run say day
execute store result score #now timer run time of minecraft:overworld add 5
