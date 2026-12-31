tellraw @a {"text":"Use give @s stick{Damage:1}, not Count:1b"}
tellraw @a ["",{"nbt":"Health","entity":"@s"},{"nbt":"first.name","storage":"text:names","interpret":false}]
tellraw @a {"nbt":"SelectedItem.components.\"minecraft:custom_data\".wand","entity":"@s"}
tellraw @a {"text":"Item","hoverEvent":{"action":"show_item","contents":{"id":"minecraft:turtle_scute","count":2,"components":{"minecraft:damage":3,"minecraft:custom_data":{"a":1}}}}}
title @a actionbar ["",{"text":"Item","hoverEvent":{"action":"show_item","contents":{"id":"minecraft:stick","count":1,"components":{"minecraft:custom_data":{"a":1}}}}}]
tellraw @a {"text":"Click","clickEvent":{"action":"run_command","value":"/give @s stick[custom_data={wand:1b}]"}}
give @s written_book[written_book_content={pages:['{"text":"x","hoverEvent":{"action":"show_item","contents":{"id":"minecraft:stick","components":{"minecraft:custom_data":{"a":1}}}}}'],title:"A",author:"B"}]
