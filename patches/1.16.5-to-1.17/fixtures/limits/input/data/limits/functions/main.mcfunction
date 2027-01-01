give @p stone 6401
give @s iron_sword{Damage:1} 101
give @p stone 6400
worldborder set 60000000
worldborder set 59999968 10
summon slime ~ ~ ~ {Size:200}
summon slime ~ ~ ~ {Size:126}
summon area_effect_cloud ~ ~ ~ {Radius:40f,Duration:100}
data modify entity @e[type=magma_cube,limit=1] Size set value 500
summon fireball ~ ~ ~ {ExplosionPower:200}
