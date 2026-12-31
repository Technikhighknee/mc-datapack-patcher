execute if predicate {condition:"minecraft:entity_properties",entity:"this",predicate:{type:"minecraft:player",type_specific:{type:"player",level:{min:5}}}} run say hello
$execute if predicate {condition:"entity_properties",entity:"this",predicate:{type:"$(type)"}} run say type_specific
execute if predicate predicates:baby_villager run summon pig ~ ~ ~ {Tags:["type_specific"]}
say {condition:"entity_properties",predicate:{type:"pig"}}
