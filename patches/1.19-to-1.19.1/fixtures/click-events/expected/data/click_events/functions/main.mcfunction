tellraw @a {"text":"Yes","clickEvent":{"action":"run_command","value":"yes"}}
tellraw @a [{"text":"Vote"},{"text":" A","clickEvent":{"action":"run_command","value":"/trigger vote set 1"}}]
tellraw @a {"text":"Hi","clickEvent":{"action":"run_command","value":"/say hi"}}
tellraw @a {"text":"Hi","clickEvent":{"action":"run_command","value":"/execute as @s run tell @p hi"}}
tellraw @a {"text":"Hi","clickEvent":{"action":"suggest_command","value":"hi"}}
give @s written_book{title:"Book",author:"Me",pages:['{"text":"Yes","clickEvent":{"action":"run_command","value":"yes"}}','{"text":"No"}']}
setblock ~ ~ ~ oak_sign{Text1:'{"text":"","clickEvent":{"action":"run_command","value":"say hi"}}'}
setblock ~ ~ ~ command_block{Command:"/tellraw @a {\"text\":\"Yes\",\"clickEvent\":{\"action\":\"run_command\",\"value\":\"yes\"}}"}
say {"text":"Yes","clickEvent":{"action":"run_command","value":"yes"}}
say hi
