give @s sign 1
give @s minecraft:rose_red 3
setblock ~ ~ ~ sign[rotation=4]{Text1:"{\"text\":\"hi\"}"}
setblock ~ ~ ~ stone_slab[type=top]
give @s diamond_sword{display:{Name:"{\"text\":\"A\"}",Lore:["Forged in the village"]},Unbreakable:1b,AttributeModifiers:[{AttributeName:"generic.attackDamage",Name:"x",Amount:5,Operation:0,UUIDLeast:1,UUIDMost:2,Slot:"mainhand"}]}
summon villager ~ ~ ~ {Profession:2,Career:1}
summon minecraft:zombie_pigman ~ ~ ~ {Anger:10s}
summon zombie ~ ~ ~ {Health:30.0f,Attributes:[{Name:"generic.maxHealth",Base:30.0d},{Name:"generic.movementSpeed",Base:0.3d}]}
replaceitem entity @s armor.head minecraft:leather_helmet{Enchantments:[{id:"minecraft:protection",lvl:1s}]}
execute as @a[nbt={SelectedItem:{id:"minecraft:sign"}}] at @s run setblock ~ ~-1 ~ grass_path
effect give @s speed 5 1 true
say give me a sign
scoreboard objectives add m minecraft.mined:minecraft.stone_slab
execute in the_nether run tp @s 0 64 0
kill @e[type=zombie_pigman]
