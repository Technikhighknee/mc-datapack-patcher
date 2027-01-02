summon donkey 1 100 1 {NoGravity:1b,Tags:["target"],ChestedHorse:1b,Items:[{Slot:2b,id:"minecraft:stone",Count:3b},{Slot:5b,id:"minecraft:dirt",Count:7b}]}
execute store result storage behavior:result first int 1 run data get entity @e[type=donkey,limit=1] Items[{Slot:2b}].Count
execute store result storage behavior:result second int 1 run data get entity @e[type=donkey,limit=1] Items[{Slot:5b}].Count
execute store success storage behavior:result none int 1 if data entity @e[type=donkey,limit=1] Items[{Slot:4b}]
execute store success storage behavior:result selected int 1 if entity @e[type=donkey,nbt={Items:[{Slot:5b,id:"minecraft:dirt"}]}]
data remove entity @e[type=donkey,limit=1] Items[{Slot:2b}]
execute store result storage behavior:result left int 1 if data entity @e[type=donkey,limit=1] Items[]
