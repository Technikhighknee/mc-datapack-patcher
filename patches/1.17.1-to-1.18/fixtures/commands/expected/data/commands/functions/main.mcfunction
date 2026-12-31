particle block_marker light ~ ~ ~
execute at @a run particle block_marker barrier ~ ~1 ~ 0 0 0 0 1 force @s
particle minecraft:flame ~ ~ ~ 0 0 0 0 1
setblock ~ ~ ~ light[level=3]
summon area_effect_cloud ~ ~ ~ {Particle:"block_marker light",Radius:2f}
locatebiome minecraft:windswept_hills
locatebiome desert
locatebiome commands:mountains
say locatebiome mountains particle light
tag @s add barrier
