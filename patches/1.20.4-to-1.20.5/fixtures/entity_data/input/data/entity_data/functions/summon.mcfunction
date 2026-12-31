summon pig ~ ~ ~ {Saddle:1b,Tags:["tag","Count"],CustomName:'{"text":"Piggy"}'}
summon item ~ ~ ~ {Item:{id:"minecraft:diamond",Count:3b,tag:{coin:1b}},PickupDelay:10}
summon zombie ~ ~ ~ {HandItems:[{id:"minecraft:iron_sword",Count:1b,tag:{Enchantments:[{id:"minecraft:sharpness",lvl:1s}]}},{}],ArmorItems:[{},{},{},{id:"minecraft:player_head",Count:1b,tag:{SkullOwner:"Notch"}}],HandDropChances:[0.0f,0.0f]}
execute at @a run summon minecraft:item_display ~ ~1 ~ {item:{id:"minecraft:stick",Count:1b,tag:{CustomModelData:7}},item_display:"fixed"}
summon horse ~ ~ ~ {Tame:1b,ArmorItem:{id:"minecraft:iron_horse_armor",Count:1b},SaddleItem:{id:"minecraft:saddle",Count:1b},Attributes:[{Name:"minecraft:horse.jump_strength",Base:0.9d}]}
summon llama ~ ~ ~ {ChestedHorse:1b,Strength:2,Items:[{Slot:2b,id:"minecraft:stone",Count:4b}]}
summon villager ~ ~ ~ {Offers:{Recipes:[{buy:{id:"minecraft:emerald",Count:2b},buyB:{id:"minecraft:air",Count:0b},sell:{id:"minecraft:scute",Count:1b,tag:{rare:1b}},maxUses:5}]}}
summon area_effect_cloud ~ ~ ~ {Particle:"block redstone_lamp[lit=true]",Radius:2f,Duration:100,effects:[{id:"minecraft:speed",amplifier:1b,duration:200}],Color:255}
summon area_effect_cloud ~ ~ ~ {Particle:"dust 1 0 0 1.5",Potion:"minecraft:healing"}
summon area_effect_cloud ~ ~ ~ {Particle:"minecraft:entity_effect",Radius:3f,Duration:20}
summon arrow ~ ~ ~ {Potion:"minecraft:poison",pickup:1b}
summon end_crystal ~ ~ ~ {BeamTarget:{X:10,Y:64,Z:-5},ShowBottom:0b}
summon bee ~ ~ ~ {HivePos:{X:1,Y:2,Z:3},FlowerPos:{X:4,Y:5,Z:6}}
summon cow ~ ~ ~ {Leash:{X:1,Y:70,Z:1},Passengers:[{id:"minecraft:armor_stand",HandItems:[{id:"minecraft:stick",Count:1b},{}]}]}
summon firework_rocket ~ ~ ~ {LifeTime:20,FireworksItem:{id:"minecraft:firework_rocket",Count:1b,tag:{Fireworks:{Flight:1b,Explosions:[{Type:0b,Colors:[I;255]}]}}}}

# Markers store the data of the datapack
summon marker ~ ~ ~ {data:{Color:3,Potion:"none",Leash:{X:1},loot:{id:"minecraft:stick",Count:1b,tag:{a:1b}}}}
data merge entity @e[type=item_frame,limit=1] {Item:{id:"minecraft:clock",Count:1b},ItemRotation:1b}
data merge entity @e[type=area_effect_cloud,limit=1] {Color:255}
effect give @s speed 10 1
