summon armor_stand ~ ~ ~ {CustomName:'{"text":"Bob","color":"Red"}',HandItems:[{id:"minecraft:stick",Count:1b,tag:{display:{Name:'5',Lore:['{"text":1}','["a",2]']}}}]}
summon text_display ~ ~ ~ {text:'10'}
summon armor_stand ~ ~ ~ {CustomName:'',Tags:["5"]}
setblock ~ ~ ~ chest{CustomName:'5'}
setblock ~ ~ ~ oak_sign{front_text:{messages:['1','"b"','{"text":"c"}','""']}}
give @s written_book{title:"5",author:"5",pages:['1','{"text":"two"}']}
give @s writable_book{pages:["1","2"]}
data modify entity @e[type=armor_stand,limit=1] CustomName set value '7'
data modify storage text:data CustomName set value '7'
data merge entity @e[type=armor_stand,limit=1] {CustomName:'true'}
