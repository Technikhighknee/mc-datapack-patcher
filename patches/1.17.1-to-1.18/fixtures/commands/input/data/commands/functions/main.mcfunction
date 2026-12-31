particle light ~ ~ ~
execute at @a run particle minecraft:barrier ~ ~1 ~ 0 0 0 0 1 force @s
particle minecraft:flame ~ ~ ~ 0 0 0 0 1
setblock ~ ~ ~ light[level=3]
summon area_effect_cloud ~ ~ ~ {Particle:"minecraft:light",Radius:2f}
locatebiome minecraft:mountains
locatebiome desert_hills
locatebiome commands:mountains
say locatebiome mountains particle light
tag @s add barrier
