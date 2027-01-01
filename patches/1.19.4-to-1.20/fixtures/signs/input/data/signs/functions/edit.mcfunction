data merge block ~ ~ ~ {Text2:'{"text":"It\'s open"}'}
data merge block ~ ~ ~ {Text1:'""',Text2:'""',Text3:'""',Text4:'"End"'}
data merge block ~ ~ ~ {GlowingText:1b,Color:"lime"}
data modify block ~ ~ ~ Text1 set from storage signs:data Text1
data modify block ~ ~ ~ Color set value "black"
data remove block 1 2 3 Text4
execute if block ~ ~ ~ oak_sign{Text1:'{"text":"Shop"}'} run say shop
execute if data block ~ ~ ~ Text2 run data get block ~ ~ ~ Text2
data modify storage signs:data Text1 set value '"Stored"'
data modify entity @e[type=item,limit=1] Item.tag.BlockEntityTag.Text1 set value '"Item"'
data merge entity @e[type=sheep,limit=1] {Color:5b}
tellraw @a {"nbt":"Text1","block":"~ ~ ~","interpret":true}
tellraw @a {"nbt":"Text1","storage":"signs:data"}
data modify block ~ ~ ~ Text1 set value '"New"'
data modify storage signs:data copy set from block ~ ~ ~
data modify block ~ ~1 ~ Text1 set from storage signs:data copy.Text1
