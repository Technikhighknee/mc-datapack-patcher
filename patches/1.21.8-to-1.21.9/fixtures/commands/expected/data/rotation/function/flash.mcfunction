particle flash{color:[1,1,1,1]} ~ ~ ~
particle minecraft:flash{color:[1,1,1,1]} ~ ~1 ~ 0 0 0 0 1 force
particle flash{color:[1,1,1,1]} ~ ~ ~
$particle flash{color:[1,1,1,1]} $(x) $(y) $(z)
particle flame ~ ~ ~
summon area_effect_cloud ~ ~ ~ {custom_particle:{type:"minecraft:flash",color:[1,1,1,1]}}
data modify storage rotation:main spell set value {type:"flash"}
