summon zombie ~ ~ ~ {equipment:{mainhand:{id:"iron_sword",count:1},feet:{id:"iron_boots",count:1},head:{id:"iron_helmet",count:1}},drop_chances:{feet:0.0f,legs:0.0f,chest:0.0f,head:1.0f,mainhand:0.0f}}
summon minecraft:armor_stand ~ ~ ~ {Invisible:1b,equipment:{head:{id:"stone",count:1}}}
summon horse ~ ~ ~ {Tame:1b,equipment:{body:{id:"iron_horse_armor",count:1},saddle:{id:"saddle",count:1}},drop_chances:{body:1.0f,saddle:2.0f}}
summon pig ~ ~ ~ {equipment:{saddle:{id:"minecraft:saddle",count:1}},drop_chances:{saddle:2.0f}}
summon phantom ~ ~ ~ {size:4,anchor_pos:[I;1,2,3]}
summon slime ~ ~ ~ {Size:4,Tags:["HandItems"]}
summon turtle ~ ~ ~ {home_pos:[I;1,2,3],has_egg:1b}
summon vex ~ ~ ~ {life_ticks:100,bound_pos:[I;1,2,3]}
summon item_frame ~ ~ ~ {block_pos:[I;1,2,3],Facing:1b}
summon minecart ~ ~ ~ {DisplayState:{Name:"stone"}}
summon arrow ~ ~ ~ {Rotation:[90f,0.0f],fall_distance:2f}
summon area_effect_cloud ~ ~ ~ {Duration:100,Tags:["marker"],Radius:0.0f,WaitTime:0}
summon area_effect_cloud ~ ~ ~ {Duration:0,Radius:0.0f,WaitTime:0}
summon minecraft:lingering_potion ~ ~ ~ {Item:{id:"minecraft:lingering_potion",count:1}}
execute summon minecraft:splash_potion run say hi
summon item ~ ~ ~ {Item:{id:"potion",count:1}}
setblock ~ ~ ~ spawner{SpawnData:{entity:{id:"zombie",equipment:{mainhand:{id:"stick",count:1}},drop_chances:{mainhand:0.0f}}},Delay:0s}
give @s zombie_spawn_egg[entity_data={id:"zombie",equipment:{mainhand:{id:"stick",count:1}}}]
give @s stick[custom_data={HandItems:[{id:"stick"}],FallDistance:1f}]
summon marker ~ ~ ~ {data:{HandItems:[1,2]}}
say HandItems:[{id:"stick"}] FallDistance
$summon zombie ~ ~ ~ {equipment:{mainhand:{id:"$(item)",count:1}},drop_chances:{mainhand:$(chance)f,offhand:0f}}
execute summon area_effect_cloud run function datapack_patcher:entities/summon_1
execute store result score @s x positioned ~ 5 ~ summon minecraft:area_effect_cloud run function datapack_patcher:entities/summon_2
summon area_effect_cloud ~ ~ ~ {Duration:100,Radius:3f,potion_contents:{custom_color:16777215},WaitTime:0,ReapplicationDelay:0}
