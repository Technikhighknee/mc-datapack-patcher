execute as @e[nbt={CustomName:'{"text":"Bob \\"B\\" O"}'}] run say Bob
execute if data entity @s {CustomName:'"Bob"'} run say Bob
execute as @e[nbt={CustomName:'{"text":"Bob","bold":true}'}] run say Bob
data merge entity @s {CustomName:''}
