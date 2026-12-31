tellraw @a 5
tellraw @a ["Score: ",10,true,{"text":3,"color":"gold"}]
tellraw @a {"text":"Hi","color":"Red","bold":"true","italic":"false"}
tellraw @a {"text":"Hi","color":"reset","type":"greeting","extra":[[]]}
tellraw @a {"text":"Page","clickEvent":{"action":"change_page","value":2}}
tellraw @a {"text":"File","clickEvent":{"action":"open_file","value":"C:/"},"insertion":5}
tellraw @a {"text":"Broken","clickEvent":{},"hoverEvent":{"action":"show_achievement","value":"x"}}
tellraw @a {"text":"Info","hoverEvent":{"action":"show_text","contents":7}}
tellraw @a {"text":"Pig","hoverEvent":{"action":"show_entity","contents":{"type":"minecraft:pig","id":"0-0-0-0-1","name":8}}}
tellraw @a {"translate":"%s of %s","with":[1,2],"color":"#00FF00"}
title @a times 10 70 20
title @a actionbar {"text":1}
bossbar add text:bar 5
bossbar set text:bar name {"text":"Boss","color":"BLUE"}
bossbar set text:bar value 5
team add red {"text":"Red","color":"Red"}
team modify red prefix 1
team modify red color red
scoreboard objectives add kills dummy {"text":7}
scoreboard objectives modify kills displayname 8
say {"text":5,"color":"Red"}
