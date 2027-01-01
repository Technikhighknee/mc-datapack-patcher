# schedule clear #old:loop
schedule clear old:loop
summon villager ~ ~ ~ {AssignProfessionWhenSpawned:1b}
# publish true creative
say schedule clear #old:loop
execute if items entity @s weapon.mainhand #minecraft:brewing_fuel run say #minecraft:brewing_fuel
execute if block ~ ~ ~ #nether_carver_replaceables run say hi
