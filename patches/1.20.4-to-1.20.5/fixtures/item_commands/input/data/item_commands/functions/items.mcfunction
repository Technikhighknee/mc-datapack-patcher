# Items without data do not change
give @s minecraft:diamond_sword 1
give @a[tag=scute] stick
say I got a stick{Damage:1} and 3 scute
tag @s add scute
scoreboard players set @s scute 1
give @s scute 5
give @s minecraft:scute
clear @s scute 1

# Data of the datapack
give @s stick{magic_wand:1b,mana:100}
give @s minecraft:carrot_on_a_stick{wand:{level:3,charges:[I;1,2]}} 2

# Names, tooltips and enchantments
give @s diamond_sword{display:{Name:'{"text":"Excalibur","color":"gold"}',Lore:['{"text":"Old, but sharp"}','"Second line"']},Unbreakable:1b,Damage:5,CustomModelData:1001,RepairCost:2}
give @s diamond_sword{Enchantments:[{id:"minecraft:sharpness",lvl:5s},{id:"sweeping",lvl:3s}],HideFlags:1}
give @s enchanted_book{StoredEnchantments:[{id:"mending",lvl:1s}]}
give @s leather_boots{display:{color:16711680},HideFlags:64}
give @s diamond_pickaxe{CanDestroy:["minecraft:stone","#minecraft:logs"],HideFlags:8}
give @s furnace{CanPlaceOn:["furnace[lit=true]"]}
give @s stick{Enchantments:[{}]}
give @s iron_sword{AttributeModifiers:[{AttributeName:"generic.attack_damage",Name:"damage",Amount:12.5,Operation:0,UUID:[I;1,2,3,4],Slot:"mainhand"}]}
give @s iron_helmet{Trim:{material:"minecraft:gold",pattern:"minecraft:coast"}}

# Data of certain items
give @s potion{Potion:"minecraft:strong_swiftness"}
give @s splash_potion{CustomPotionColor:255,custom_potion_effects:[{id:"minecraft:speed",duration:200,amplifier:1b}]}
give @s suspicious_stew{effects:[{id:"minecraft:night_vision",duration:100}]}
give @s player_head{SkullOwner:"Notch"}
give @s player_head{SkullOwner:{Id:[I;1,2,3,4],Properties:{textures:[{Value:"ZXhhbXBsZQ=="}]}}}
give @s firework_rocket{Fireworks:{Flight:2b,Explosions:[{Type:1b,Colors:[I;16711680],FadeColors:[I;255],Trail:1b,Flicker:1b}]}} 3
give @s firework_star{Explosion:{Type:4b,Colors:[I;1]}}
give @s written_book{title:"Rules",author:"Admin",pages:['{"text":"Be nice"}','["",{"text":"Have fun","bold":true}]']}
give @s writable_book{pages:["First page","Second page"]}
give @s filled_map{map:3,display:{MapColor:255}}
give @s compass{LodestonePos:{X:1,Y:64,Z:-3},LodestoneDimension:"minecraft:the_nether",LodestoneTracked:0b}
give @s goat_horn{instrument:"minecraft:ponder_goat_horn"}
give @s crossbow{Charged:1b,ChargedProjectiles:[{id:"minecraft:arrow",Count:1b}]}
give @s bundle{Items:[{id:"minecraft:scute",Count:3b}]}
give @s knowledge_book{Recipes:["minecraft:stick"]}
give @s axolotl_bucket{Variant:4,Age:-100}
give @s pig_spawn_egg{EntityTag:{id:"minecraft:pig",Saddle:1b}}
give @s armor_stand{EntityTag:{Marker:1b}}

# Data of certain blocks
give @s chest{BlockEntityTag:{Lock:"key",Items:[{Slot:0b,id:"minecraft:stick",Count:2b,tag:{wand:1b}}]}}
give @s barrel{BlockEntityTag:{LootTable:"minecraft:chests/igloo_chest",LootTableSeed:5L}}
give @s white_banner{BlockEntityTag:{Patterns:[{Pattern:"cre",Color:15},{Pattern:"bs",Color:14}]}}
give @s shield{BlockEntityTag:{Base:4,Patterns:[{Pattern:"mr",Color:0}]}}
give @s beehive{BlockEntityTag:{Bees:[{EntityData:{id:"minecraft:bee"},TicksInHive:3,MinOccupationTicks:10}]},BlockStateTag:{honey_level:5}}
give @s spawner{BlockEntityTag:{Delay:20s,SpawnData:{entity:{id:"minecraft:pig"}}}}

# Other commands with items
execute as @a run item replace entity @s weapon.mainhand with minecraft:stick{wand:1b} 1
item replace entity @e[type=horse,limit=1] horse.armor with diamond_horse_armor{Enchantments:[{id:protection,lvl:4s}]}
item replace block ~ ~ ~ container.0 with paper{note:"a b"}
item replace entity @s weapon.offhand from entity @e[type=horse,limit=1] horse.armor
item modify entity @s weapon.mainhand item_commands:rename
loot give @s mine ~ ~ ~ diamond_pickaxe{Enchantments:[{id:"silk_touch",lvl:1s}]}
loot give @s mine ~ ~ ~ mainhand
loot spawn ~ ~ ~ fish minecraft:gameplay/fishing ~ ~ ~ fishing_rod{Enchantments:[{id:"luck_of_the_sea",lvl:3s}]}

# Item predicates still accept items with additional data
clear @s stick{wand:1b} 1
clear @a #minecraft:planks{quest:{id:"wood"}} 0
clear @a #minecraft:axolotl_tempt_items
execute store success score @s found run clear @s diamond_sword{Damage:0,Enchantments:[{id:"minecraft:sharpness",lvl:5s}]} 0
clear @s potion{Potion:"minecraft:swiftness"}
clear @s paper{CustomModelData:3,display:{Name:'"Ticket"'}}
clear @s stick{Unbreakable:1b}
clear @s written_book{title:"Rules",pages:['{"text":"Be nice"}','["Bye",{"text":"!"}]']}
clear @s writable_book{pages:["Draft"]}
clear @s stick{AttributeModifiers:[{AttributeName:"generic.luck",UUID:[I;1,2,3,4]}]}
