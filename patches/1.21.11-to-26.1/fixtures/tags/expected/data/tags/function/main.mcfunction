execute if block ~ ~-1 ~ #minecraft:substrate_overworld run say on dirt
execute if block ~ ~-1 ~ #minecraft:substrate_overworld[snowy=true] run fill ~ ~ ~ ~1 ~ ~1 minecraft:stone replace #minecraft:substrate_overworld
execute if block ~ ~ ~ minecraft:dirt if block ~ ~ ~ #tags:dirt run say #dirt
execute if block ~ ~-1 ~ #minecraft:supports_dry_vegetation run say dry
give @s shears[can_break={blocks:"#minecraft:substrate_overworld"}]
