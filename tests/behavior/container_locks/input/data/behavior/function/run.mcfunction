setblock 1 100 1 chest{Items:[{Slot:0b,id:"minecraft:writable_book",count:1,components:{"minecraft:writable_book_content":{pages:[{raw:"my key"}]}}}]}
setblock 2 100 1 chest{Lock:"old"}
execute store result storage behavior:result none int 1 run data get block 1 100 1 Lock
data modify block 1 100 1 Lock set from block 1 100 1 Items[0].components."minecraft:writable_book_content".pages[0].raw
execute store success storage behavior:result has int 1 run data get block 1 100 1 Lock
execute store success storage behavior:result has2 int 1 run data get block 2 100 1 Lock
data modify block 2 100 1 Lock set value ""
execute store success storage behavior:result gone int 1 run data get block 2 100 1 Lock
summon zombie 3 100 3 {NoAI:1b,Tags:["s"],ArmorItems:[{},{id:"iron_leggings",count:1},{},{id:"stone",count:1}]}
summon zombie 3 100 5 {NoAI:1b,Tags:["t"],ArmorItems:[{id:"iron_boots",count:1},{},{},{id:"dirt",count:1}]}
execute as @e[tag=s] if data entity @s ArmorItems run data modify entity @e[tag=t,limit=1] ArmorItems set from entity @s ArmorItems
execute store success storage behavior:result h int 1 if entity @e[tag=t,nbt={ArmorItems:[{},{id:"minecraft:iron_leggings"},{},{id:"minecraft:stone"}]}]
execute store success storage behavior:result b int 1 if entity @e[tag=t,nbt={ArmorItems:[{id:"minecraft:iron_boots"}]}]
