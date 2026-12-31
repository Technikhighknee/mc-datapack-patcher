execute if predicate {condition:"minecraft:entity_properties",entity:"this",predicate:{"minecraft:entity_type":"minecraft:player","minecraft:type_specific/player":{level:{min:5}}}} run say hello
$execute if predicate {condition:"entity_properties",entity:"this",predicate:{"minecraft:entity_type":"$(type)"}} run say type_specific
execute if predicate predicates:baby_villager run summon pig ~ ~ ~ {Tags:["type_specific"]}
say {condition:"entity_properties",predicate:{type:"pig"}}
