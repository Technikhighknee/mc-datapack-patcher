summon zombie ~ ~ ~ {HandItems:[{id:"iron_sword",count:1},{}],ArmorItems:[{id:"iron_boots",count:1},{},{},{id:"iron_helmet",count:1}],ArmorDropChances:[0.0f,0.0f,0.0f,1.0f]}
summon minecraft:armor_stand ~ ~ ~ {ArmorItems:[{},{},{},{id:"stone",count:1}],Invisible:1b}
summon horse ~ ~ ~ {Tame:1b,SaddleItem:{id:"saddle",count:1},body_armor_item:{id:"iron_horse_armor",count:1},body_armor_drop_chance:1.0f}
summon pig ~ ~ ~ {Saddle:1b}
summon phantom ~ ~ ~ {Size:4,AX:1,AY:2,AZ:3}
summon slime ~ ~ ~ {Size:4,Tags:["HandItems"]}
summon turtle ~ ~ ~ {HomePosX:1,HomePosY:2,HomePosZ:3,TravelPosX:0,TravelPosY:0,TravelPosZ:0,HasEgg:1b}
summon vex ~ ~ ~ {LifeTicks:100,BoundX:1,BoundY:2,BoundZ:3}
summon item_frame ~ ~ ~ {TileX:1,TileY:2,TileZ:3,Facing:1b}
summon minecart ~ ~ ~ {CustomDisplayTile:1b,DisplayState:{Name:"stone"}}
summon arrow ~ ~ ~ {Rotation:[90f],FallDistance:2f}
summon area_effect_cloud ~ ~ ~ {Duration:100,Tags:["marker"]}
summon area_effect_cloud ~ ~ ~
summon potion ~ ~ ~ {Item:{id:"minecraft:lingering_potion",count:1}}
execute summon minecraft:potion run say hi
summon item ~ ~ ~ {Item:{id:"potion",count:1}}
setblock ~ ~ ~ spawner{SpawnData:{entity:{id:"zombie",HandItems:[{id:"stick",count:1},{}]}}}
give @s zombie_spawn_egg[entity_data={id:"zombie",HandItems:[{id:"stick",count:1},{}]}]
give @s stick[custom_data={HandItems:[{id:"stick"}],FallDistance:1f}]
summon marker ~ ~ ~ {data:{HandItems:[1,2]}}
say HandItems:[{id:"stick"}] FallDistance
$summon zombie ~ ~ ~ {HandItems:[{id:"$(item)",count:1},{}],HandDropChances:[$(chance)f,0f]}
execute summon area_effect_cloud run tag @s add cloud
execute store result score @s x positioned ~ 5 ~ summon minecraft:area_effect_cloud at @s if block ~ ~ ~ stone run data get entity @s Pos[1]
summon area_effect_cloud ~ ~ ~ {Duration:100,Radius:3f}
