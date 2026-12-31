particle flash ~ ~ ~
particle minecraft:flash ~ ~1 ~ 0 0 0 0 1 force
particle flash{} ~ ~ ~
$particle flash $(x) $(y) $(z)
particle flame ~ ~ ~
summon area_effect_cloud ~ ~ ~ {custom_particle:{type:"minecraft:flash"}}
data modify storage rotation:main spell set value {type:"flash"}
