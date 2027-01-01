execute as @e[nbt={CustomName:'{"text":"Bob \\"B\\" O"}'}] run say Bob
execute if data entity @s {CustomName:'"Bob"'} run say Bob
execute as @e[nbt={CustomName:'{"text":"Bob","bold":true}'}] run say Bob
data merge entity @s {CustomName:''}
execute as @e[nbt={CustomName:'{"bold":true,"extra":[{"text":"z"}],"translate":"x.y","fallback":"f","with":["a"]}'}] run say styled
execute if block ~ ~ ~ oak_sign{front_text:{messages:['{"color":"red","text":"x"}']}} run say sign
execute as @e[nbt={CustomName:'{"hoverEvent":{"action":"show_item","contents":{"id":"minecraft:stick"}},"text":"Bob"}'}] run say unknown
summon marker ~ ~ ~ {CustomName:'[]'}
