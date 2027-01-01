data modify block ~ ~ ~ front_text.messages[1] set value "{\"text\":\"It's open\"}"
data merge block ~ ~ ~ {front_text:{messages:['""','""','""','"End"']}}
data merge block ~ ~ ~ {front_text:{color:"lime",has_glowing_text:1b}}
data modify block ~ ~ ~ front_text.messages[0] set from storage signs:data Text1
data modify block ~ ~ ~ front_text.color set value "black"
data modify block 1 2 3 front_text.messages[3] set value '{"text":""}'
execute if block ~ ~ ~ oak_sign{front_text:{messages:['{"text":"Shop"}']}} run say shop
execute if data block ~ ~ ~ front_text.messages[1] run data get block ~ ~ ~ front_text.messages[1]
data modify storage signs:data Text1 set value '"Stored"'
data modify entity @e[type=item,limit=1] Item.tag.BlockEntityTag.front_text.messages[0] set value '"Item"'
data merge entity @e[type=sheep,limit=1] {Color:5b}
tellraw @a {"nbt":"front_text.messages[0]","block":"~ ~ ~","interpret":true}
tellraw @a {"nbt":"Text1","storage":"signs:data"}
data modify block ~ ~ ~ front_text.messages[0] set value '"New"'
data modify storage signs:data copy set from block ~ ~ ~
data modify block ~ ~1 ~ front_text.messages[0] set from storage signs:data copy.front_text.messages[0]
