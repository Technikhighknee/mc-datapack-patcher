data modify storage behavior:data item set value {id:"minecraft:stick",count:1}
data modify storage behavior:data item.components."minecraft:food" set value {nutrition:2,saturation:1f,eat_seconds:3f}
data modify storage behavior:data item.components."minecraft:fire_resistant" set value {}
summon item 1 100 1 {NoGravity:1b,Tags:["food"],Item:{id:"minecraft:stone",count:1}}
data modify entity @e[tag=food,limit=1] Item set from storage behavior:data item
execute store result storage behavior:result nutrition int 1 run data get entity @e[tag=food,limit=1] Item.components."minecraft:food".nutrition
execute store result storage behavior:result seconds int 1 run data get entity @e[tag=food,limit=1] Item.components."minecraft:food".eat_seconds
execute store success storage behavior:result is_fireproof int 1 if data entity @e[tag=food,limit=1] Item.components."minecraft:fire_resistant"
data modify entity @e[tag=food,limit=1] Item.components."minecraft:food" set value {nutrition:5,saturation:1f,eat_seconds:1f}
execute store result storage behavior:result changed int 1 run data get entity @e[tag=food,limit=1] Item.components."minecraft:food".nutrition
execute store result storage behavior:result changed_seconds int 1 run data get entity @e[tag=food,limit=1] Item.components."minecraft:food".eat_seconds
data remove entity @e[tag=food,limit=1] Item.components."minecraft:food"
execute store success storage behavior:result is_edible int 1 if data entity @e[tag=food,limit=1] Item.components."minecraft:food"
