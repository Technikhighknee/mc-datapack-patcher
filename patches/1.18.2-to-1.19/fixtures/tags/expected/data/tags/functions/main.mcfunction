execute if block ~ ~ ~ #minecraft:wool_carpets run say #carpets
fill ~ ~ ~ ~5 ~ ~5 air replace #wool_carpets
clear @s #dampens_vibrations
execute if block ~ ~ ~ #occludes_vibration_signals run say wool
execute if block ~ ~ ~ #tags:carpets run say stone
