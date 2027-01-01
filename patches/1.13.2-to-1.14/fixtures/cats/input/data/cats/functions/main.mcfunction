summon minecraft:ocelot ~ ~ ~ {CatType:2,Sitting:1b}
summon ocelot ~ ~ ~ {CatType:0}
summon pig ~ ~ ~ {Passengers:[{id:"minecraft:ocelot",CatType:3}]}
execute as @e[type=ocelot] run say hi
say ocelot
kill @e[type=ocelot,nbt={CatType:2}]
kill @e[type=ocelot,nbt={CatType:0}]
summon ocelot ~ ~ ~ {OwnerUUID:"069a79f4-44e9-4726-a5be-fca90e38aaf5"}
setblock ~ ~ ~ spawner{SpawnData:{id:"ocelot",CatType:1}}
