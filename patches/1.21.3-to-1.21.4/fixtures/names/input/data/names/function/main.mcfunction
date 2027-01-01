execute as @e[nbt={CustomName:'{"text":"Bob","italic":false,"color":"red","bold":true}'}] run say Bob
execute as @e[nbt={CustomName:'{"text":"","extra":[{"text":"Bob","italic":false,"color":"red","bold":true}]}'}] run say nested
execute as @e[nbt={CustomName:'{"translate":"block.minecraft.stone"}'}] run say unchanged
execute as @e[nbt={CustomName:'"Bob"'}] run say plain
summon pig ~ ~ ~ {CustomName:'{"text":"Bob","italic":false,"color":"red","bold":true}'}
execute as @e[nbt={CustomName:'{"italic":false,"text":"Bob"}'}] run say never
