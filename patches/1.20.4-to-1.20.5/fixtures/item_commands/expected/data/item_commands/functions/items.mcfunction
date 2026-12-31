# Items without data do not change
give @s minecraft:diamond_sword 1
give @a[tag=scute] stick
say I got a stick{Damage:1} and 3 scute
tag @s add scute
scoreboard players set @s scute 1
give @s turtle_scute 5
give @s minecraft:turtle_scute
clear @s turtle_scute 1

# Data of the datapack
give @s stick[custom_data={magic_wand:1b,mana:100}]
give @s minecraft:carrot_on_a_stick[custom_data={wand:{level:3,charges:[I;1,2]}}] 2

# Names, tooltips and enchantments
give @s diamond_sword[custom_name='{"text":"Excalibur","color":"gold"}',lore=['{"text":"Old, but sharp"}','"Second line"'],damage=5,repair_cost=2,custom_model_data=1001,unbreakable={}]
give @s diamond_sword[enchantments={levels:{"minecraft:sharpness":5,"minecraft:sweeping_edge":3},show_in_tooltip:false}]
give @s enchanted_book[stored_enchantments={levels:{"minecraft:mending":1}}]
give @s leather_boots[dyed_color={rgb:16711680,show_in_tooltip:false}]
give @s diamond_pickaxe[can_break={predicates:[{blocks:"minecraft:stone"},{blocks:"#minecraft:logs"}],show_in_tooltip:false}]
give @s furnace[can_place_on={predicates:[{blocks:"minecraft:furnace",state:{lit:"true"}}]}]
give @s stick[enchantment_glint_override=true]
give @s iron_sword[attribute_modifiers={modifiers:[{type:"minecraft:generic.attack_damage",uuid:[I;1,2,3,4],name:"damage",amount:12.5,operation:"add_value",slot:"mainhand"}]}]
give @s iron_helmet[trim={material:"minecraft:gold",pattern:"minecraft:coast"}]

# Data of certain items
give @s potion[potion_contents={potion:"minecraft:strong_swiftness"}]
give @s splash_potion[potion_contents={custom_color:255,custom_effects:[{id:"minecraft:speed",duration:200,amplifier:1b}]}]
give @s suspicious_stew[suspicious_stew_effects=[{id:"minecraft:night_vision",duration:100}]]
give @s player_head[profile={name:"Notch"}]
give @s player_head[profile={id:[I;1,2,3,4],properties:[{name:"textures",value:"ZXhhbXBsZQ=="}]}]
give @s firework_rocket[fireworks={explosions:[{shape:"large_ball",colors:[I;16711680],fade_colors:[I;255],has_trail:true,has_twinkle:true}],flight_duration:2}] 3
give @s firework_star[firework_explosion={shape:"burst",colors:[I;1]}]
give @s written_book[written_book_content={pages:['{"text":"Be nice"}','["",{"text":"Have fun","bold":true}]'],title:"Rules",author:"Admin"}]
give @s writable_book[writable_book_content={pages:["First page","Second page"]}]
give @s filled_map[map_color=255,map_id=3]
give @s compass[lodestone_tracker={target:{pos:[I;1,64,-3],dimension:"minecraft:the_nether"},tracked:false}]
give @s goat_horn[instrument="minecraft:ponder_goat_horn"]
give @s crossbow[charged_projectiles=[{id:"minecraft:arrow",count:1}]]
give @s bundle[bundle_contents=[{id:"minecraft:turtle_scute",count:3}]]
give @s knowledge_book[recipes=["minecraft:stick"]]
give @s axolotl_bucket[bucket_entity_data={Age:-100,Variant:4}]
give @s pig_spawn_egg[entity_data={id:"minecraft:pig",Saddle:1b}]
give @s armor_stand[entity_data={id:"minecraft:armor_stand",Marker:1b}]

# Data of certain blocks
give @s chest[container=[{slot:0,item:{id:"minecraft:stick",count:2,components:{"minecraft:custom_data":{wand:1b}}}}],lock="key"]
give @s barrel[container_loot={loot_table:"minecraft:chests/igloo_chest",seed:5L}]
give @s white_banner[banner_patterns=[{pattern:"minecraft:creeper",color:"black"},{pattern:"minecraft:stripe_bottom",color:"red"}]]
give @s shield[banner_patterns=[{pattern:"minecraft:rhombus",color:"white"}],base_color="yellow"]
give @s beehive[block_state={honey_level:"5"},bees=[{entity_data:{id:"minecraft:bee"},ticks_in_hive:3,min_ticks_in_hive:10}]]
give @s spawner[block_entity_data={id:"minecraft:mob_spawner",Delay:20s,SpawnData:{entity:{id:"minecraft:pig"}}}]

# Other commands with items
execute as @a run item replace entity @s weapon.mainhand with minecraft:stick[custom_data={wand:1b}] 1
item replace entity @e[type=horse,limit=1] armor.body with diamond_horse_armor[enchantments={levels:{"minecraft:protection":4}}]
item replace block ~ ~ ~ container.0 with paper[custom_data={note:"a b"}]
item replace entity @s weapon.offhand from entity @e[type=horse,limit=1] armor.body
item modify entity @s weapon.mainhand item_commands:rename
loot give @s mine ~ ~ ~ diamond_pickaxe[enchantments={levels:{"minecraft:silk_touch":1}}]
loot give @s mine ~ ~ ~ mainhand
loot spawn ~ ~ ~ fish minecraft:gameplay/fishing ~ ~ ~ fishing_rod[enchantments={levels:{"minecraft:luck_of_the_sea":3}}]

# Item predicates still accept items with additional data
clear @s stick[custom_data~{wand:1b}] 1
clear @a #minecraft:planks[custom_data~{quest:{id:"wood"}}] 0
clear @a #minecraft:axolotl_food
execute store success score @s found run clear @s diamond_sword[damage=0,enchantments~[{enchantment:"minecraft:sharpness",levels:5}]] 0
clear @s potion[potion_contents~"minecraft:swiftness"]
clear @s paper[custom_name='"Ticket"',custom_model_data=3]
clear @s stick[unbreakable]
clear @s written_book[written_book_content~{title:"Rules",pages:{contains:[{text:"Be nice"},{text:"Bye",extra:[{text:"!"}]}]}}]
clear @s writable_book[writable_book_content~{pages:{contains:["Draft"]}}]
clear @s stick[attribute_modifiers~{modifiers:{contains:[{attribute:"minecraft:generic.luck",id:[I;1,2,3,4]}]}}]
