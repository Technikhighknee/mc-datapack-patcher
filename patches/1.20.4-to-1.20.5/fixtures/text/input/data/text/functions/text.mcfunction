tellraw @a {"text":"Use give @s stick{Damage:1}, not Count:1b"}
tellraw @a ["",{"nbt":"Health","entity":"@s"},{"nbt":"first.name","storage":"text:names","interpret":false}]
tellraw @a {"nbt":"SelectedItem.tag.wand","entity":"@s"}
tellraw @a {"text":"Item","hoverEvent":{"action":"show_item","contents":{"id":"minecraft:scute","count":2,"tag":"{Damage:3,a:1b}"}}}
title @a actionbar ["",{"text":"Item","hoverEvent":{"action":"show_item","value":"{id:\"minecraft:stick\",Count:1b,tag:{a:1b}}"}}]
tellraw @a {"text":"Click","clickEvent":{"action":"run_command","value":"/give @s stick{wand:1b}"}}
give @s written_book{title:"A",author:"B",pages:['{"text":"x","hoverEvent":{"action":"show_item","contents":{"id":"minecraft:stick","tag":"{a:1b}"}}}']}
