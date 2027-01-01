summon minecraft:cat ~ ~ ~ {CatType:2,Sitting:1b}
summon ocelot ~ ~ ~ {}
summon pig ~ ~ ~ {Passengers:[{id:"minecraft:cat",CatType:3}]}
execute as @e[type=#datapack_patcher:ocelot] run say hi
say ocelot
kill @e[type=cat,nbt={CatType:2}]
kill @e[type=minecraft:ocelot]
summon ocelot ~ ~ ~ {Trusting:true}
setblock ~ ~ ~ spawner{SpawnData:{id:"cat",CatType:1}}
