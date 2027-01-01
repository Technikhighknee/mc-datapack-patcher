execute if predicate {type:"minecraft:location_check",predicate:{fluid:{fluids:"minecraft:water",state:{source:"true"}}}} run say minecraft:flowing_water
execute if predicate {type:"minecraft:location_check",predicate:{fluid:{fluids:"minecraft:water"}}} run say hi
place feature {type:"minecraft:spring_feature",state:{id:"minecraft:water"},valid_blocks:"minecraft:stone"}
place feature {type:"minecraft:sequence",features:[{feature:"wet:spring",placement:[{type:"minecraft:cuboid",xz_size:3,y_size:2}]}]}
data modify storage wet:data block set value {fluids:"minecraft:water",state:{falling:"true"}}
setblock ~ ~ ~ water[level=8]
place feature {type:"spring_feature",state:{id:"water",properties:{level:"8",source:"false"}},valid_blocks:"stone"}
