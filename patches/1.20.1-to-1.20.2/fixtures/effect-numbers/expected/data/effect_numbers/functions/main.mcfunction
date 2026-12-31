execute store result score @s effect run data get entity @s active_effects[0].id
execute store result score @s beacon run data get block ~ ~ ~ primary_effect
summon zombie ~ ~ ~ {active_effects:[{id:99,duration:20}]}
