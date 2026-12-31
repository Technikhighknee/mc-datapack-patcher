tellraw @a {"text":"Run","click_event":{"action":"run_command","command":"/say hi"},"hover_event":{"action":"show_text","value":{"text":"Hover"}}}
tellraw @a ["",{"text":"a","click_event":{"action":"suggest_command","command":"/help"}},{"text":"b","click_event":{"action":"open_url","url":"https://minecraft.net/a%20b?x=1"}},{"text":"c","click_event":{"action":"copy_to_clipboard","value":"copied"}}]
give @s written_book[written_book_content={title:"a",author:"b",pages:[{text:"Next",click_event:{action:"change_page",page:2}},"2"]}]
tellraw @a {"text":"a","hover_event":{"action":"show_item","id":"minecraft:stick"}}
tellraw @a {"text":"a","hover_event":{"action":"show_item","id":"minecraft:stick","count":2,"components":{"minecraft:custom_name":"Wand","minecraft:unbreakable":{},"minecraft:tooltip_display":{"hidden_components":["minecraft:unbreakable"]}}}}
tellraw @a {"text":"a","hover_event":{"action":"show_item","id":"minecraft:stick","count":1}}
tellraw @a {"text":"a","hover_event":{"action":"show_entity","id":"minecraft:pig","uuid":"00000000-0000-0000-0000-000000000001","name":{"text":"Pig"}}}
tellraw @a {"text":"both","click_event":{"action":"run_command","command":"/say a"}}
setblock ~ ~ ~ oak_sign{front_text:{messages:[{text:"a",click_event:{action:"run_command",command:"say sign"}},"","",""]}}
tellraw @a {"text":"a","click_event":{"action":"run_command","command":"/give @s stick[custom_name=\"Wand\"]"}}
tellraw @a {"text":"a","click_event":{"action":"run_command","command":"say slash"}}
tellraw @a {"text":"a"}
say {"clickEvent":{"action":"run_command","value":"/say hi"}}
$tellraw @a {"text":"a","click_event":{"action":"open_url","url":"$(url)"}}
