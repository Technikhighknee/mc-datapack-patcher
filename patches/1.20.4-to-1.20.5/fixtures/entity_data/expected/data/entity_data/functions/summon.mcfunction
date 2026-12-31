summon pig ~ ~ ~ {Saddle:1b,Tags:["tag","Count"],CustomName:'{"text":"Piggy"}'}
summon item ~ ~ ~ {Item:{id:"minecraft:diamond",count:3,components:{"minecraft:custom_data":{coin:1b}}},PickupDelay:10}
summon zombie ~ ~ ~ {HandItems:[{id:"minecraft:iron_sword",count:1,components:{"minecraft:enchantments":{levels:{"minecraft:sharpness":1}}}},{}],ArmorItems:[{},{},{},{id:"minecraft:player_head",count:1,components:{"minecraft:profile":{name:"Notch"}}}],HandDropChances:[0.0f,0.0f]}
execute at @a run summon minecraft:item_display ~ ~1 ~ {item:{id:"minecraft:stick",count:1,components:{"minecraft:custom_model_data":7}},item_display:"fixed"}
summon horse ~ ~ ~ {Tame:1b,body_armor_item:{id:"minecraft:iron_horse_armor",count:1},SaddleItem:{id:"minecraft:saddle",count:1},Attributes:[{Name:"minecraft:generic.jump_strength",Base:0.9d}],body_armor_drop_chance:2.0f}
summon llama ~ ~ ~ {ChestedHorse:1b,Strength:2,Items:[{Slot:0b,id:"minecraft:stone",count:4}]}
summon villager ~ ~ ~ {Offers:{Recipes:[{buy:{id:"minecraft:emerald",count:2},sell:{id:"minecraft:turtle_scute",count:1,components:{"minecraft:custom_data":{rare:1b}}},maxUses:5}]}}
summon area_effect_cloud ~ ~ ~ {Particle:{type:"minecraft:block",block_state:{Name:"minecraft:redstone_lamp",Properties:{lit:"true"}}},Radius:2f,Duration:100,potion_contents:{custom_color:255,custom_effects:[{id:"minecraft:speed",amplifier:1b,duration:200}]}}
summon area_effect_cloud ~ ~ ~ {Particle:{type:"minecraft:dust",color:[1.0,0.0,0.0],scale:1.5},potion_contents:{potion:"minecraft:healing"}}
summon area_effect_cloud ~ ~ ~ {Radius:3f,Duration:20}
summon arrow ~ ~ ~ {pickup:1b,item:{id:"minecraft:tipped_arrow",count:1,components:{"minecraft:potion_contents":{potion:"minecraft:poison"}}}}
summon end_crystal ~ ~ ~ {beam_target:[I;10,64,-5],ShowBottom:0b}
summon bee ~ ~ ~ {hive_pos:[I;1,2,3],flower_pos:[I;4,5,6]}
summon cow ~ ~ ~ {leash:[I;1,70,1],Passengers:[{id:"minecraft:armor_stand",HandItems:[{id:"minecraft:stick",count:1},{}]}]}
summon firework_rocket ~ ~ ~ {LifeTime:20,FireworksItem:{id:"minecraft:firework_rocket",count:1,components:{"minecraft:fireworks":{explosions:[{shape:"small_ball",colors:[I;255]}],flight_duration:1}}}}

# Markers store the data of the datapack
summon marker ~ ~ ~ {data:{Color:3,Potion:"none",Leash:{X:1},loot:{id:"minecraft:stick",count:1,components:{"minecraft:custom_data":{a:1b}}}}}
data merge entity @e[type=item_frame,limit=1] {Item:{id:"minecraft:clock",count:1},ItemRotation:1b}
data merge entity @e[type=area_effect_cloud,limit=1] {potion_contents:{custom_color:255}}
effect give @s speed 10 1
