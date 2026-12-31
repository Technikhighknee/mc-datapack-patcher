item replace entity @s armor.head with minecraft:diamond_helmet{Enchantments:[{id:"minecraft:protection",lvl:4s}]} 1
item replace entity @e[type=zombie,limit=1] weapon.mainhand with air
item replace block 0 64 0 container.0 with stone 64
execute as @a at @s run item replace block ~ ~-1 ~ container.26 with minecraft:stick
say replaceitem entity @s armor.head stone
