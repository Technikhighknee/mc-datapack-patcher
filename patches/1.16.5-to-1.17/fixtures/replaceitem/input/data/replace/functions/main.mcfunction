replaceitem entity @s armor.head minecraft:diamond_helmet{Enchantments:[{id:"minecraft:protection",lvl:4s}]} 1
replaceitem entity @e[type=zombie,limit=1] weapon.mainhand air
replaceitem block 0 64 0 container.0 stone 64
execute as @a at @s run replaceitem block ~ ~-1 ~ container.26 minecraft:stick
say replaceitem entity @s armor.head stone
