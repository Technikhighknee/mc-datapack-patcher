setblock ~ ~ ~ chest[facing=north]
setblock ~ ~ ~ chest[facing=north]{Items:[{Slot:0b,id:"minecraft:apple",count:5},{Slot:1b,id:"minecraft:stick",count:1,components:{"minecraft:custom_data":{key:1b}}}]} replace
fill ~ ~ ~ ~1 ~ ~ barrel{Items:[{Slot:0b,id:"minecraft:turtle_scute",count:1}]} replace chest{Items:[{Slot:0b,id:"minecraft:turtle_scute"}]}
setblock ~ ~ ~ white_banner{patterns:[{pattern:"minecraft:creeper",color:"black"}]}
setblock ~ ~ ~ player_head{profile:{name:"Notch"}}
setblock ~ ~ ~ beehive{flower_pos:[I;1,2,3],bees:[{entity_data:{id:"minecraft:bee"},ticks_in_hive:0,min_ticks_in_hive:600}]}
setblock ~ ~ ~ end_gateway{exit_portal:[I;100,50,0],ExactTeleport:1b}
setblock ~ ~ ~ lectern[has_book=true]{Book:{id:"minecraft:written_book",count:1,components:{"minecraft:written_book_content":{pages:['"x"'],title:"A",author:"B"}}}}
setblock ~ ~ ~ command_block{Command:"give @a stick[damage=1,custom_data={quest:1b}]",auto:1b}
data merge block ~ ~ ~ {Items:[{Slot:0b,id:"minecraft:stone",count:1}]}
execute if block ~ ~ ~ chest{Items:[{id:"minecraft:stick",count:1,components:{"minecraft:custom_data":{key:1b}}}]} run say open
clone ~ ~ ~ ~1 ~1 ~1 ~ ~5 ~ filtered chest{Items:[{count:2}]}
