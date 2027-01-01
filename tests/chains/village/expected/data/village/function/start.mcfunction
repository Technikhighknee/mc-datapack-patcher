give @s oak_sign 1
give @s minecraft:red_dye 3
setblock ~ ~ ~ oak_sign[rotation=4]{front_text:{messages:[{text:"hi"},{text:""},{text:""},{text:""}]},is_waxed:1b}
setblock ~ ~ ~ smooth_stone_slab[type=top]
give @s diamond_sword[custom_name={text:"A"},lore=[{text:"Forged in the village"}],attribute_modifiers=[{id:"minecraft:00000000-0000-0002-0000-000000000001",type:"minecraft:attack_damage",amount:5,operation:"add_value",slot:"mainhand"}],unbreakable={}]
summon villager ~ ~ ~ {VillagerData:{profession:"minecraft:cleric",level:1,type:"minecraft:plains"},Xp:1}
summon minecraft:zombified_piglin ~ ~ ~ {AngerTime:10}
summon zombie ~ ~ ~ {Health:30.0f,attributes:[{id:"minecraft:max_health",base:30.0d},{id:"minecraft:movement_speed",base:0.3d}]}
item replace entity @s armor.head with minecraft:leather_helmet[enchantments={"minecraft:protection":1}]
execute as @a[nbt={SelectedItem:{id:"minecraft:oak_sign"}}] at @s run setblock ~ ~-1 ~ dirt_path
effect give @s speed 5 1 true
say give me a sign
scoreboard objectives add m minecraft.mined:minecraft.smooth_stone_slab
execute in the_nether run tp @s 0 64 0
kill @e[type=zombified_piglin]
