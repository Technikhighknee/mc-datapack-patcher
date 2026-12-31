summon zombie ~ ~ ~ {CustomName:'"Bob"',Passengers:[{id:"minecraft:pig",CustomName:'{"text":"Pig","color":"aqua"}'}]}
summon text_display ~ ~ ~ {text:'["",{"text":"Hi"}]',Tags:["text"]}
setblock ~ ~ ~ oak_sign{front_text:{messages:['"a"','{"text":"b"}','""','""']}}
data merge entity @s {CustomName:'"New"'}
data modify entity @s CustomName set value '{"text":"New"}'
data modify entity @s text set value '"New"'
data modify entity @s Item.components."minecraft:lore" append value '"More"'
data modify block ~ ~ ~ front_text.messages[0] set value '"First"'
summon marker ~ ~ ~ {data:{CustomName:'plain',text:"plain"}}
data modify entity @s Item.components merge value {"minecraft:custom_name":'{"text":"a"}'}
data get entity @s CustomName
tellraw @a {"text":"Hello","color":"red"}
title @a actionbar ["",{"text":"Hello"}]
tellraw @a {"translate":"%s","with":[true,"a"]}
tellraw @a {"text":"a\/b"}
