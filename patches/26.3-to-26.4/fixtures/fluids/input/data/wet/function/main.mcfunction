execute if predicate {type:"minecraft:location_check",predicate:{fluid:{fluids:"minecraft:water"}}} run say minecraft:flowing_water
execute if predicate {type:"minecraft:location_check",predicate:{fluid:{fluids:["minecraft:water","minecraft:flowing_water"]}}} run say hi
place feature {type:"minecraft:spring_feature",state:{id:"minecraft:water",properties:{falling:"true"}},valid_blocks:"minecraft:stone"}
place feature {type:"minecraft:sequence",features:[{feature:"wet:spring",placement:[{type:"minecraft:cuboid",xz_size:2,y_size:1}]}]}
data modify storage wet:data block set value {fluids:"minecraft:water",state:{falling:"true"}}
setblock ~ ~ ~ water[level=8]
place feature {type:"spring_feature",state:{id:"flowing_water"},valid_blocks:"stone"}
