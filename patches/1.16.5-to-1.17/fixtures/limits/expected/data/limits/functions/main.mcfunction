execute as @p run function datapack_patcher:limits/main_1
function datapack_patcher:limits/main_2
give @p stone 6400
worldborder set 59999968
worldborder set 59999968 10
summon slime ~ ~ ~ {Size:126}
summon slime ~ ~ ~ {Size:126}
summon area_effect_cloud ~ ~ ~ {Radius:32f,Duration:100}
data modify entity @e[type=magma_cube,limit=1] Size set value 126
summon fireball ~ ~ ~ {ExplosionPower:127}
