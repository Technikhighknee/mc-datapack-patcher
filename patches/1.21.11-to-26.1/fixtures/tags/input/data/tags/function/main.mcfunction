execute if block ~ ~-1 ~ #minecraft:dirt run say on dirt
execute if block ~ ~-1 ~ #dirt[snowy=true] run fill ~ ~ ~ ~1 ~ ~1 minecraft:stone replace #dirt
execute if block ~ ~ ~ minecraft:dirt if block ~ ~ ~ #tags:dirt run say #dirt
execute if block ~ ~-1 ~ #minecraft:dry_vegetation_may_place_on run say dry
give @s shears[can_break={blocks:"#minecraft:dirt"}]
