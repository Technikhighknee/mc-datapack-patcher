execute store result score #count results run function results:silent
execute as @a store success score @s results run function #results:all
execute store result score #count results run function results:returning
execute as @a run function results:silent
say execute store result score #count results run function results:silent
gamerule maxCommandChainLength 100000
execute store result score #last results run function results:cond_yes
execute store success score #last results run function results:none
execute store success score #last results run function results:empty
execute store result score #last results run function results:nested_cond
execute store result score #last results run function results:macro {n:3}
execute store result score #last results run function results:recurse
execute store result score #last results run function #results:two
