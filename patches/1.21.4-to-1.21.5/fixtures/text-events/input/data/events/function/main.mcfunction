tellraw @a {"text":"Run","clickEvent":{"action":"run_command","value":"/say hi"},"hoverEvent":{"action":"show_text","contents":{"text":"Hover"}}}
tellraw @a ["",{"text":"a","clickEvent":{"action":"suggest_command","value":"/help"}},{"text":"b","clickEvent":{"action":"open_url","value":"https://minecraft.net/a%20b?x=1"}},{"text":"c","clickEvent":{"action":"copy_to_clipboard","value":"copied"}}]
give @s written_book[written_book_content={title:"a",author:"b",pages:['{"text":"Next","clickEvent":{"action":"change_page","value":"2"}}','"2"']}]
tellraw @a {"text":"a","hoverEvent":{"action":"show_item","contents":"minecraft:stick"}}
tellraw @a {"text":"a","hoverEvent":{"action":"show_item","contents":{"id":"minecraft:stick","count":2,"components":{"minecraft:custom_name":"\"Wand\"","minecraft:unbreakable":{"show_in_tooltip":false}}}}}
tellraw @a {"text":"a","hoverEvent":{"action":"show_item","value":"{id:\"minecraft:stick\",count:1}"}}
tellraw @a {"text":"a","hoverEvent":{"action":"show_entity","contents":{"type":"minecraft:pig","id":"00000000-0000-0000-0000-000000000001","name":{"text":"Pig"}}}}
tellraw @a {"text":"both","clickEvent":{"action":"run_command","value":"/say a"},"click_event":{"action":"run_command","command":"/say a"}}
setblock ~ ~ ~ oak_sign{front_text:{messages:['{"text":"a","clickEvent":{"action":"run_command","value":"say sign"}}','""','""','""']}}
tellraw @a {"text":"a","clickEvent":{"action":"run_command","value":"/give @s stick[custom_name='\"Wand\"']"}}
tellraw @a {"text":"a","clickEvent":{"action":"run_command","value":"say slash"}}
tellraw @a {"text":"a","clickEvent":{"action":"open_url","value":"www.example.com"}}
say {"clickEvent":{"action":"run_command","value":"/say hi"}}
$tellraw @a {"text":"a","click_event":{"action":"open_url","url":"$(url)"}}
