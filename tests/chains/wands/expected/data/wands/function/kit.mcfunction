give @s minecraft:diamond_sword[custom_name={text:"Excalibur",color:"gold",italic:false},lore=[{text:"Old blade"}],enchantments={"minecraft:sharpness":5},unbreakable={},custom_data={kit:1b},tooltip_display={hidden_components:["minecraft:enchantments","minecraft:unbreakable"]}] 1
give @p potion[potion_contents={potion:"minecraft:strong_healing",custom_color:255}]
give @p written_book[written_book_content={pages:[{text:"Click",click_event:{action:"run_command",command:"/give @s stick[custom_data={a:1b}]"}}],title:"Guide",author:"Me"}]
give @s player_head[profile={name:"Notch"}]
give @s carrot_on_a_stick[custom_model_data={floats:[7]},custom_data={wand:1b}]
execute as @a[nbt={SelectedItem:{id:"minecraft:carrot_on_a_stick",components:{"minecraft:custom_data":{wand:1b}}}}] run function wands:cast
execute as @a[scores={use=1..},nbt={equipment:{head:{id:"minecraft:diamond_helmet"}}}] run say helmet {a:1}
execute store result score @s n run clear @s carrot_on_a_stick[custom_data~{wand:1b}] 0
summon zombie ~ ~ ~ {attributes:[{id:"max_health",base:40d}],Health:40f,CustomName:"Boss",equipment:{mainhand:{id:"minecraft:iron_sword",count:1,components:{"minecraft:enchantments":{"minecraft:fire_aspect":1}}},head:{id:"leather_helmet",count:1,components:{"minecraft:dyed_color":255}}},drop_chances:{mainhand:0.0f,head:0.0f}}
summon item ~ ~1 ~ {Item:{id:"minecraft:diamond",count:3,components:{"minecraft:custom_data":{special:1b}}},PickupDelay:20s}
data modify storage wands:x item set from entity @s SelectedItem.components."minecraft:custom_data".wand
item replace entity @s armor.chest with elytra[damage=10,attribute_modifiers=[{id:"minecraft:00000001-0000-0002-0000-000300000004",type:"minecraft:armor",amount:4,operation:"add_value",slot:"chest"}]]
particle dust{color:[1.0,0.0,0.0],scale:1.0} ~ ~ ~ 0 0 0 0 1
particle block{block_state:"stone"} ~ ~ ~ 0 0 0 0 1
setblock ~ ~ ~ chest{Items:[{Slot:0b,id:"apple",count:5}]}
kill @e[type=item,nbt={Item:{id:"minecraft:dirt"}}]
attribute @s max_health modifier add minecraft:00000001-0002-0003-0004-000000000005 4 add_value
tellraw @a ["",{"text":"Hi","hover_event":{"action":"show_text","value":"yo"}}]
gamerule advance_time false
time of minecraft:overworld set 1000
