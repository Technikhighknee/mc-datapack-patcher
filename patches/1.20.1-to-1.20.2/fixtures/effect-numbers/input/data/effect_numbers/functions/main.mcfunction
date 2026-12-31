execute store result score @s effect run data get entity @s ActiveEffects[0].Id
execute store result score @s beacon run data get block ~ ~ ~ Primary
summon zombie ~ ~ ~ {ActiveEffects:[{Id:99,Duration:20}]}
