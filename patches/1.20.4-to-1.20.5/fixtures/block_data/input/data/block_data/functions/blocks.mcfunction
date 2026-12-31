setblock ~ ~ ~ chest[facing=north]
setblock ~ ~ ~ chest[facing=north]{Items:[{Slot:0b,id:"minecraft:apple",Count:5b},{Slot:1b,id:"minecraft:stick",Count:1b,tag:{key:1b}}]} replace
fill ~ ~ ~ ~1 ~ ~ barrel{Items:[{Slot:0b,id:"minecraft:scute",Count:1b}]} replace chest{Items:[{Slot:0b,id:"minecraft:scute"}]}
setblock ~ ~ ~ white_banner{Patterns:[{Pattern:"cre",Color:15}]}
setblock ~ ~ ~ player_head{SkullOwner:{Name:"Notch"}}
setblock ~ ~ ~ beehive{FlowerPos:{X:1,Y:2,Z:3},Bees:[{EntityData:{id:"minecraft:bee"},TicksInHive:0,MinOccupationTicks:600}]}
setblock ~ ~ ~ end_gateway{ExitPortal:{X:100,Y:50,Z:0},ExactTeleport:1b}
setblock ~ ~ ~ lectern[has_book=true]{Book:{id:"minecraft:written_book",Count:1b,tag:{title:"A",author:"B",pages:['"x"']}}}
setblock ~ ~ ~ command_block{Command:"give @a stick{Damage:1,quest:1b}",auto:1b}
data merge block ~ ~ ~ {Items:[{Slot:0b,id:"minecraft:stone",Count:1b}]}
execute if block ~ ~ ~ chest{Items:[{id:"minecraft:stick",Count:1b,tag:{key:1b}}]} run say open
clone ~ ~ ~ ~1 ~1 ~1 ~ ~5 ~ filtered chest{Items:[{Count:2b}]}
