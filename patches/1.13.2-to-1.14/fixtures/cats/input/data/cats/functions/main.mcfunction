summon minecraft:ocelot ~ ~ ~ {CatType:2,Sitting:1b}
summon ocelot ~ ~ ~ {CatType:0}
summon pig ~ ~ ~ {Passengers:[{id:"minecraft:ocelot",CatType:3}]}
execute as @e[type=ocelot] run say hi
say ocelot
