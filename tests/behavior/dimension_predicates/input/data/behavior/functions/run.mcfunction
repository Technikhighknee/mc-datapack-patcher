summon armor_stand 3 100 3 {NoGravity:1b,Tags:["a"]}
execute store result storage behavior:result nether int 1 if entity @e[tag=a,predicate=behavior:nether]
execute store result storage behavior:result over int 1 if entity @e[tag=a,predicate=behavior:over]
execute store result storage behavior:result overg int 1 if entity @e[tag=a,predicate=behavior:overg]
