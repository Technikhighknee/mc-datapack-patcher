execute store result score #count results run function results:silent
execute as @a store success score @s results run function #results:all
execute store result score #count results run function results:returning
execute as @a run function results:silent
say execute store result score #count results run function results:silent
gamerule maxCommandChainLength 100000
