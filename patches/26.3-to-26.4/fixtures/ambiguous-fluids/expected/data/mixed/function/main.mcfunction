execute if predicate {type:"minecraft:any_of",terms:[{type:"location_check",offsetY:-1,predicate:{fluid:{fluids:"water",state:{source:"true"}}}},{type:"location_check",offsetY:-1,predicate:{fluid:{fluids:"lava",state:{source:"false"}}}}]} run say hi
execute if predicate {type:"location_check",predicate:{fluid:{fluids:"water",state:{falling:"true"}}}} run say never
