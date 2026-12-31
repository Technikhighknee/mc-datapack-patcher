execute if block ~ ~ ~ #minecraft:carpets run say #carpets
fill ~ ~ ~ ~5 ~ ~5 air replace #carpets
clear @s #occludes_vibration_signals
execute if block ~ ~ ~ #occludes_vibration_signals run say wool
execute if block ~ ~ ~ #tags:carpets run say stone
