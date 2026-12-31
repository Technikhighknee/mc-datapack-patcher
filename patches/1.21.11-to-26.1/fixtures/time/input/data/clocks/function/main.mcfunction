time set day
time set noon
execute in minecraft:the_nether run time set midnight
time set 6000
time add 1d
execute store result score #now timer run time query daytime
execute store result score #days timer run time query day
time query gametime
$time set $(time)
say time set day
scoreboard players set time timer 5
execute if predicate {condition:"minecraft:time_check",value:{max:12000},period:24000} run say day
execute store result score #now timer run time add 5
